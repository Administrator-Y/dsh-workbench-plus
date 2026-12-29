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

import { readFile } from 'node:fs/promises'

import { Config, LINK_ENABLED_FIELD, SHELL_ENABLED_FIELD, linkEnabledOf, shellEnabledOf } from './config.js'
import {
  DISCOVERY_TTL_MS,
  detectInstalledShells,
  mergeShells,
} from './shells.js'

/**
 * Configuration schema, exported from the plugin entry under the name the
 * settings provider looks for.
 *
 * The name matters: the provider resolves a plugin's schema off its runtime as
 * `Config`, and a plugin without one never appears in the settings document.
 * The browser half then sees the namespace as `unavailable` and every write is
 * refused — which is how the switch silently did nothing.
 *
 * The runtime is not this module namespace: the loader unwraps an entry to
 * `exports.default ?? exports` before mounting it. While `default` was
 * `{ apply }`, every named export — including this schema — was invisible to
 * the settings provider, no matter how the schema itself was built. The default
 * object therefore repeats `Config`; `test/skill.test.mjs` pins that, because
 * the failure is silent and looks exactly like a mis-marked schema.
 */
export { Config, LINK_ENABLED_FIELD, SHELL_ENABLED_FIELD, linkEnabledOf, shellEnabledOf }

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
 * @param {() => boolean} [options.enabled] - live switch; when it returns false the stock list is returned untouched.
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
    // Prefer the raw own method over a read through the controller proxy.
    // Cordis returns a fresh shadow-method proxy on every read of a service
    // method; storing that wrapper as the original would leave a proxy voice
    // behind after restore, and the identity check below would never match.
    let ownDescriptor
    try {
      ownDescriptor = Object.getOwnPropertyDescriptor(controller, 'shells')
    } catch {
      ownDescriptor = undefined
    }
    stockState = {
      method: ownDescriptor !== undefined && ownDescriptor !== null
        && typeof ownDescriptor.value === 'function'
        ? ownDescriptor.value
        : controller.shells,
      hadOwn: ownDescriptor !== undefined,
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
    // The switch is read on every call rather than at install time, so turning
    // it off/on in the browser needs no remount or re-wrap. An uncertain read
    // is treated as off: the Host then serves the untouched upstream list,
    // which is the fail-open behaviour.
    let active = false
    try {
      active = typeof options.enabled === 'function' ? options.enabled() !== false : true
    } catch {
      active = false
    }
    if (!active) return stock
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
  /**
   * Whether the controller still carries this installer's own patch.
   *
   * Read the property descriptor rather than `controller.shells`: a Cordis
   * traceable service wraps every method read in a fresh shadow proxy, so
   * `controller.shells === patched` is always false through that proxy.
   * @returns {boolean} true while our own data property is the current method.
   */
  const isCurrentPatch = () => {
    try {
      const descriptor = Object.getOwnPropertyDescriptor(controller, 'shells')
      return descriptor !== undefined && descriptor.value === patched
    } catch {
      return false
    }
  }
  const restore = () => {
    if (restored) return
    restored = true
    try {
      if (isCurrentPatch()) {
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
 * Services this plugin needs. Deliberately empty.
 *
 * `skills` cannot be listed here: a service named at plugin level must be
 * present before `apply()` runs, and a missing one parks the fiber instead of
 * calling it — which is what happened at 0.7.1, where the whole plugin went
 * quiet rather than the skill alone. `skills` is reached through `ctx.inject`
 * inside `apply`, the same optional way the terminal controller is, so this
 * plugin applies even on a host that has no skill registry.
 */
export const inject = []

/**
 * Register the link-format skill through `ctx.inject`.
 *
 * Wrapped in its own inject so a host without `skills` costs the plugin
 * nothing but the skill: the fiber still applies, the shell discovery below
 * still runs, and the client half is untouched. The provider is registered
 * regardless of the current switch value — it decides what to list when
 * asked, so turning the switch does not need a remount.
 * @param {object} ctx - host plugin context.
 * @param {object} log - logger facade.
 * @param {object} [config] - resolved plugin configuration with live values.
 * @returns {void}
 */
function installSkillRegistration(ctx, log, config) {
  try {
    if (typeof ctx.inject !== 'function') {
      log.warn('ctx.inject is unavailable; the link-format skill is not registered')
      return
    }
    ctx.inject(['skills'], (scope) => {
      const skills = typeof scope.get === 'function' ? scope.get('skills') : scope.skills
      if (skills === undefined || skills === null) {
        log.warn('skills service is unavailable; the link-format skill is not registered')
        return
      }
      registerLocalFileLinkSkill({ skills, config, ctx }, log)
      log.info('link-format skill registered')
    })
  } catch (error) {
    log.warn('could not register the link-format skill', error)
  }
}

/**
 * The link rule injected into every system prompt.
 *
 * The skill catalog carries only a one-line description and its body is loaded
 * on demand, so a model can answer a file listing without ever loading it — the
 * clean-VM session did exactly that: four file names in a table, no link. The
 * prompt section is not optional: it is assembled into every request, and it
 * reads the live switch, so turning the feature off removes the rule on the
 * next turn instead of leaving an instruction for links that no longer work.
 *
 * Kept to two sentences: it is repeated in every request of every session.
 */
const PROMPT_LINK_RULE = [
  'Local file links: when a reply names a local file the user could open — including every row of a file listing or table — write it as a clickable Markdown link `[name](file:///C:/full/path/name.ext)`, with the absolute path, forward slashes, and three slashes after `file:`.',
  'A bare file name or path is not clickable, so a listing that shows names only cannot be opened; keep paths inside code blocks as plain text.',
].join(' ')

/**
 * Register the link rule as a system-prompt section.
 *
 * Fail-open at every step: a host without the service keeps the skill-only
 * behaviour, and a registration failure never blocks the other capabilities.
 * @param {object} ctx - host plugin context.
 * @param {object} log - logger facade.
 * @param {object} [config] - resolved plugin configuration with live values.
 * @returns {void}
 */
function installPromptGuidance(ctx, log, config) {
  try {
    if (typeof ctx.inject !== 'function') return
    ctx.inject(['systemPrompt'], (scope) => {
      const prompt = typeof scope.get === 'function' ? scope.get('systemPrompt') : scope.systemPrompt
      if (prompt === undefined || prompt === null || typeof prompt.section !== 'function') {
        log.warn('systemPrompt is unavailable; local-file links rely on the skill alone')
        return
      }
      scope.effect(() => prompt.section({
        name: 'workbench-plus:local-file-links',
        // Sits just before the first-party deliverable-file references, so both
        // path rules read together near the end of the instructions.
        order: 8950,
        // The text contains no {{variable}} references; disabling interpolation
        // keeps any future example literal.
        interpolate: false,
        text: () => (linkEnabledOf(config) ? PROMPT_LINK_RULE : ''),
      }), 'workbench-plus: local-file link guidance')
    })
  } catch (error) {
    log.warn('could not add the local-file link guidance to the system prompt', error)
  }
}

/**
 * Host plugin entry point.
 *
 * The skill and the prompt rule teach the link format the browser half
 * intercepts, so both follow the same switch: with the feature off, `file:///`
 * links are inert and instructing the model to write them would produce dead
 * links. The switch is read from this plugin's own `Config` — a live reference,
 * not a snapshot — so a change needs neither a restart nor a remount.
 * @param {object} ctx - host plugin context.
 * @param {object} [config] - resolved plugin configuration.
 */
export function apply(ctx, config) {
  const log = createLog(ctx)
  installSkillRegistration(ctx, log, config)
  installPromptGuidance(ctx, log, config)
  if (!linkEnabledOf(config)) {
    log.info('local-file links are switched off; the link-format skill stays hidden')
  }
  if (!shellEnabledOf(config)) {
    log.info('terminal shell auto-detection is switched off; the stock shell list is served unchanged')
  }
  try {
    ctx.inject(['terminalController'], (scope) => {
      const controller = typeof scope.get === 'function' ? scope.get('terminalController') : scope.terminalController
      if (controller === undefined || controller === null) {
        log.warn('terminalController is unavailable; shell auto-detection is disabled')
        return
      }
      scope.effect(() => {
        try {
          return installShellDiscovery(controller, { log, enabled: () => shellEnabledOf(config) })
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


/** Rank that keeps this skill behind a workspace's own one with the same name. */
const WORKBENCH_SKILL_RANK = 600

/** Provider label this plugin registers its skill under. */
const WORKBENCH_SKILL_PROVIDER = 'dsh-workbench-plus'

/**
 * Read the skill body shipped next to this module.
 *
 * Read on every load rather than cached: the file is a few kilobytes, a skill
 * body is fetched only when the model asks for it, and caching would keep
 * serving a stale body across a plugin update.
 * @returns {Promise<string>} the Markdown body.
 */
function readSkillBody() {
  const url = new URL('../skills/local-file-links.md', import.meta.url)
  return readFile(url, 'utf8')
}

/**
 * Register the local-file link skill so the model knows the format.
 *
 * The renderer only turns `[name](file:///…)` into a clickable link; a bare
 * path, a backticked path, or a malformed `file:` URL stays inert text. Nothing
 * in DSH tells the model that, so without this skill every transcript mentions
 * files as plain strings and the link handling this plugin adds never gets a
 * link to act on.
 *
 * A registered provider rather than a `bundledSkillDir` entry: that option is
 * profile-level configuration owned by the user, while a plugin that documents
 * its own behaviour should carry the instructions for it.
 *
 * The provider is registered even while the switch is off and filters at
 * catalog time instead. `dsh-skill` caches a catalog snapshot per revision and
 * rebuilds it when a registration changes, so the catalog would otherwise keep
 * listing a skill that `apply()` had decided not to register — the restart that
 * cost. Reading the live config per `list()` call, plus `control.invalidate()`
 * on `loader/volatile-update`, makes the switch take effect on the next turn.
 * @param {object} ctx - `{ skills, config?, ctx? }` host handles.
 * @param {object} log - logger facade.
 * @returns {void}
 */
export function registerLocalFileLinkSkill(ctx, log) {
  try {
    const skills = typeof ctx?.skills === 'object' && ctx.skills !== null
      ? ctx.skills
      : (typeof ctx?.get === 'function' ? ctx.get('skills') : undefined)
    if (skills === undefined || skills === null || typeof skills.registerProvider !== 'function') {
      log.warn('skills registry is unavailable; the link-format skill is not registered')
      return
    }
    const config = ctx?.config
    /** Whether the switch is on right now. Absent config means the pre-switch default: on. */
    const listable = () => linkEnabledOf(config)
    const candidate = {
      name: 'local-file-links',
      description: 'Write every local file a reply names as a clickable Markdown link [name](file:///C:/full/path/file.md) — three slashes, forward slashes, absolute path. This is the form the file-opening settings act on. Use whenever the reply names files the user could open, including each row of a directory listing or table.',
      whenToUse: 'The reply names local files the user could open — directory listings, tables and generated reports included. Skip only paths inside code blocks and discussion of path syntax itself.',
      invocation: { modelInvocable: true, userInvocable: false },
      provider: WORKBENCH_SKILL_PROVIDER,
      source: 'bundled',
    }
    skills.registerProvider((control) => {
      // The catalog cache is keyed by a revision counter; only a registration
      // change or `control.invalidate()` moves it. Listen for the loader's
      // commit so a switch flip drops the cached snapshot instead of waiting
      // for a restart. An older host without the event simply keeps the
      // previous behaviour.
      try {
        const host = ctx?.ctx
        if (typeof host?.on === 'function' && typeof control?.invalidate === 'function') {
          host.on('loader/volatile-update', () => {
            try {
              control.invalidate()
            } catch (error) {
              log.warn('could not refresh the skill catalog after a settings change', error)
            }
          })
        }
      } catch (error) {
        log.warn('could not subscribe to settings changes', error)
      }
      return {
        name: WORKBENCH_SKILL_PROVIDER,
        list: () => Promise.resolve(
          listable() ? [{ ...candidate, rank: WORKBENCH_SKILL_RANK, locator: null }] : [],
        ),
        async get(current, options) {
          // A cached snapshot can still name the skill for one turn after the
          // switch went off; refuse rather than hand the model a dead format.
          if (!listable()) return undefined
          let content
          try {
            content = await readSkillBody()
          } catch (error) {
            // A missing body must not break the session: report it and let the
            // caller fall back to whatever it does without this skill.
            log.warn('could not read the link-format skill body', error)
            return undefined
          }
          return { ...candidate, content }
        },
      }
    })
  } catch (error) {
    // Fail-open: skill registration is an aid, never a prerequisite.
    log.warn('could not register the link-format skill', error)
  }
}

/**
 * Host plugin entry point.
 *
 * The default export is what the loader mounts (it unwraps to
 * `exports.default ?? exports`), so it must carry everything the platform
 * reads off the runtime — the settings provider looks for `Config` there, not
 * on the module namespace.
 */
export default { Config, apply }
