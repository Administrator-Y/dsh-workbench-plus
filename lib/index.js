/**
 * dsh-workbench-plus — host half.
 *
 * The Web terminal menu asks the Terminal Controller for installed shells.
 * The controller only advertises its configured candidates (`shellCandidates`)
 * and derives launch arguments from the executable name. This plugin extends
 * that discovery with shells installed on the machine and knows their proper
 * launch arguments (Git Bash, WSL, Nushell, PowerShell 7).
 *
 * The extension is installed on the live Terminal Controller instance and is
 * removed again when the plugin is unloaded. It never replaces the stock
 * result: the stock list stays first and in order, discovered shells are
 * appended and duplicate paths are removed.
 */

import {
  DISCOVERY_TTL_MS,
  detectInstalledShells,
  mergeShells,
} from './shells.js'

/** Controller-owned symbol recording the active patch so reloads do not stack wrappers. */
const PATCH_STATE = Symbol.for('dsh-workbench-plus.shells')

/** Controller-owned symbol recording the unwrapped stock method for this lifetime. */
const STOCK_STATE = Symbol.for('dsh-workbench-plus.stock-shells')

/**
 * Create a logger facade that never throws, even when the host logger shape
 * changes between DSH releases.
 * @param {object} ctx - host plugin context.
 * @returns {{ info: (...args: unknown[]) => void, warn: (...args: unknown[]) => void }}
 */
export function createLog(ctx) {
  const noop = () => {}
  try {
    const candidate = ctx?.logger
    const sink = typeof candidate === 'function' ? candidate('workbench-plus') : candidate
    const write = (level, args) => {
      try {
        if (sink && typeof sink[level] === 'function') {
          sink[level](...args)
          return
        }
        if (sink && typeof sink === 'function') {
          sink(...args)
          return
        }
        const method = level === 'warn' ? console.warn : console.info
        method('[workbench-plus]', ...args)
      } catch {
        /* Logging must never affect terminal discovery. */
      }
    }
    return {
      info: (...args) => write('info', args),
      warn: (...args) => write('warn', args),
      debug: noop,
    }
  } catch {
    return { info: noop, warn: noop, debug: noop }
  }
}

/**
 * Describe a profile list for one diagnostic line.
 * @param {Array<{ name?: string }>} profiles - shell profiles.
 * @returns {string} comma-separated display names.
 */
function describeProfiles(profiles) {
  if (!Array.isArray(profiles) || profiles.length === 0) return 'none'
  return profiles.map((profile) => profile.name ?? profile.path ?? '?').join(', ')
}

/**
 * Cached, failure-tolerant discovery facade.
 *
 * A failed refresh keeps the last successful result. Concurrent refreshes
 * share one probe. This is what keeps a transient WSL timeout from making a
 * previously offered shell disappear from the menu.
 * @param {object} [options] - discovery options.
 * @param {() => Promise<Array<{ path: string, name: string, args: string[] }>>} [options.detect] - probe.
 * @param {number} [options.ttl] - successful-result lifetime.
 * @param {() => number} [options.now] - clock, injectable for tests.
 * @param {object} [options.log] - logger facade.
 * @returns {{ read: () => Promise<Array<{ path: string, name: string, args: string[] }>> }}
 */
export function createShellDiscovery(options = {}) {
  const detect = options.detect ?? detectInstalledShells
  const ttl = options.ttl ?? DISCOVERY_TTL_MS
  const now = options.now ?? Date.now
  const log = options.log ?? { info() {}, warn() {} }
  let at = 0
  let profiles = []
  let running
  let signature = ''

  const refresh = () => {
    if (running !== undefined) return running
    running = Promise.resolve()
      .then(() => detect())
      .then((found) => {
        profiles = Array.isArray(found) ? found : []
        at = now()
        const next = profiles.map((profile) => `${profile.path}\u0000${profile.name}`).join('\u0001')
        if (next !== signature) {
          signature = next
          log.info(`detected additional shells: ${describeProfiles(profiles)}`)
        }
        return profiles
      })
      .catch((error) => {
        log.warn('shell discovery failed; keeping the previous result', error)
        return profiles
      })
      .finally(() => {
        running = undefined
      })
    return running
  }

  return {
    read() {
      if (at !== 0 && now() - at < ttl) return Promise.resolve(profiles)
      return refresh()
    },
  }
}

/**
 * Install the discovery extension on one Terminal Controller instance.
 * @param {object} controller - live Terminal Controller service.
 * @param {object} [options] - extension options.
 * @param {{ read: () => Promise<Array<object>> }} [options.discovery] - discovery facade.
 * @param {object} [options.log] - logger facade.
 * @param {string} [options.platform] - target platform for path comparison.
 * @returns {() => void} disposer restoring the stock method.
 */
export function installShellDiscovery(controller, options = {}) {
  if (controller === null || typeof controller !== 'object' || typeof controller.shells !== 'function') {
    throw new TypeError('terminalController.shells is not callable')
  }
  const log = options.log ?? { info() {}, warn() {} }
  const discovery = options.discovery ?? createShellDiscovery({ log })

  // HMR can replace the plugin module before the previous fiber's cleanup
  // runs. Restore the previous wrapper first, then always capture the *stock*
  // method (never a wrapper) so reloads cannot stack layers.
  const previous = controller[PATCH_STATE]
  if (previous !== undefined && typeof previous.restore === 'function') {
    try {
      previous.restore()
    } catch {
      /* A stale patch is best effort; STOCK_STATE still unwraps it below. */
    }
  }

  let stockState = controller[STOCK_STATE]
  if (stockState === undefined || typeof stockState.method !== 'function') {
    stockState = {
      method: controller.shells,
      hadOwn: Object.prototype.hasOwnProperty.call(controller, 'shells'),
    }
    try {
      Object.defineProperty(controller, STOCK_STATE, {
        value: stockState,
        configurable: true,
        enumerable: false,
        writable: true,
      })
    } catch {
      /* A frozen controller still gets the functional patch; only unwrapping is lost. */
    }
  }
  const original = stockState.method
  const hadOwn = stockState.hadOwn

  const patched = async function patchedShells(agent, signal) {
    const stock = await original.call(controller, agent, signal)
    try {
      const extras = await discovery.read()
      if (!Array.isArray(extras) || extras.length === 0) return stock
      return mergeShells(stock, extras, 12, options.platform ?? process.platform)
    } catch (error) {
      log.warn('shell merge failed; returning the stock menu', error)
      return stock
    }
  }
  // Make the wrapper's identity visible to diagnostics without changing its call shape.
  patched.__dshWorkbenchPlus = true
  controller.shells = patched

  let restored = false
  const state = { restore: () => {} }
  const restore = () => {
    if (restored) return
    restored = true
    try {
      if (controller.shells === patched) {
        if (hadOwn) controller.shells = original
        else delete controller.shells
        // Only the instance that puts the stock method back may clear the
        // stock record; a newer wrapper may still be using it.
        if (controller[STOCK_STATE] === stockState) {
          try {
            delete controller[STOCK_STATE]
          } catch {
            /* ignore */
          }
        }
      }
    } catch {
      /* The controller may already be disposed; nothing useful to do. */
    }
    try {
      if (controller[PATCH_STATE] === state) delete controller[PATCH_STATE]
    } catch {
      /* ignore */
    }
  }
  state.restore = restore

  try {
    Object.defineProperty(controller, PATCH_STATE, {
      value: state,
      configurable: true,
      enumerable: false,
      writable: true,
    })
  } catch {
    /* A frozen controller still gets the functional patch; only dedupe is lost. */
  }

  return restore
}

/**
 * Host plugin entry point.
 * @param {object} ctx - host plugin context.
 */
export function apply(ctx) {
  const log = createLog(ctx)
  try {
    ctx.inject(['terminalController'], (scope) => {
      const controller = typeof scope.get === 'function' ? scope.get('terminalController') : scope.terminalController
      if (controller === undefined || controller === null) {
        log.warn('terminalController is unavailable; shell auto-detection is disabled')
        return
      }
      scope.effect(() => {
        try {
          return installShellDiscovery(controller, { log })
        } catch (error) {
          log.warn('could not install shell auto-detection', error)
          return undefined
        }
      }, 'workbench-plus: terminal shell discovery')
    })
  } catch (error) {
    log.warn('could not subscribe to terminalController', error)
  }
}

export default { apply }
