/**
 * Shell discovery for the "New terminal" menu.
 *
 * This module deliberately depends on Node only (no Cordis, no DSH services)
 * so the detection rules can be unit-tested against temporary directories.
 *
 * It never executes a discovered shell. The only external command is
 * `wsl.exe --list --quiet`, which is read-only, hidden and time-boxed.
 */

import { constants as fsConstants } from 'node:fs'
import { access, lstat, readdir, readlink, stat } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { delimiter, dirname, extname, join, normalize, posix as posixPath, resolve, win32 as win32Path } from 'node:path'

/** How long a successful discovery result is served before re-probing. */
export const DISCOVERY_TTL_MS = 30_000

/** Upper bound for `wsl --list`; a stuck WSL service must not stall the menu. */
export const WSL_TIMEOUT_MS = 1_500

/** Filesystem names Windows treats as executables for PATH lookup. */
const WINDOWS_EXTENSIONS = ['.exe', '.cmd', '.bat', '.com']

/** Standard Windows Apps execution-alias directory suffix. */
const WINDOWS_APPS = 'WindowsApps'

/**
 * Normalize a path for equality checks.
 * @param {string} value - candidate path.
 * @param {string} [platform] - target platform, defaults to the host.
 * @returns {string} normalized comparison key.
 */
export function normalizeForCompare(value, platform = process.platform) {
  if (typeof value !== 'string' || value === '') return ''
  const pathImpl = platform === 'win32' ? win32Path : posixPath
  let key = pathImpl.normalize(value)
  if (platform === 'win32') {
    key = key.toLowerCase()
    if (key.length > 3 && key.endsWith('\\')) key = key.slice(0, -1)
  }
  return key
}

/**
 * Compare two version-like dotted strings, newest first.
 * @param {string} left - dotted version.
 * @param {string} right - dotted version.
 * @returns {number} standard sort order.
 */
function compareVersions(left, right) {
  const a = String(left).split('.').map((part) => Number.parseInt(part, 10) || 0)
  const b = String(right).split('.').map((part) => Number.parseInt(part, 10) || 0)
  const length = Math.max(a.length, b.length)
  for (let index = 0; index < length; index += 1) {
    const diff = (a[index] ?? 0) - (b[index] ?? 0)
    if (diff !== 0) return diff
  }
  return 0
}

/**
 * The Windows "Program Files" roots a discovery pass may inspect.
 *
 * `ProgramFiles` / `ProgramW6432` / `ProgramFiles(x86)` are the authority: a
 * caller that supplies an environment (tests, a WSL bridge, a Host with a
 * redirected profile) means exactly that environment. Scanning a hard-coded
 * `C:\Program Files` on top of it makes discovery leak the host machine into a
 * stubbed run — a fake environment would still report the developer's real
 * PowerShell 7 install.
 *
 * Only when the environment names none of the three variables at all do we
 * fall back to the documented default location.
 * @param {Record<string, string | undefined>} env - environment variables.
 * @returns {string[]} unique program-files roots, in probe order.
 */
function programFilesRoots(env) {
  const roots = new Set()
  for (const root of [env.ProgramFiles, env.ProgramW6432, env['ProgramFiles(x86)']]) {
    if (typeof root === 'string' && root !== '') roots.add(root)
  }
  if (roots.size === 0) roots.add('C:\\Program Files')
  return [...roots]
}

/**
 * Decode and parse `wsl.exe --list --quiet` output.
 * Newer WSL may emit UTF-8 (WSL_UTF8=1); older WSL emits UTF-16LE.
 * @param {string | Buffer | Uint8Array | null | undefined} raw - command output.
 * @returns {string[]} distro names in output order.
 */
export function parseWslDistros(raw) {
  if (raw === null || raw === undefined) return []
  let text
  if (typeof raw === 'string') {
    text = raw
  } else {
    const bytes = Buffer.isBuffer(raw) ? raw : Buffer.from(raw)
    // UTF-16LE output contains a NUL in almost every ASCII code unit.
    text = bytes.includes(0) ? bytes.toString('utf16le') : bytes.toString('utf8')
  }
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1)
  text = text.replace(/\u0000/gu, '')
  const seen = new Set()
  const distros = []
  for (const line of text.split(/\r?\n/u)) {
    let name = line.trim()
    if (name.startsWith('*')) name = name.slice(1).trim()
    if (name === '') continue
    // Defensive: some locales add a header despite --quiet.
    if (/^(windows subsystem for linux|wsl)\b/iu.test(name)) continue
    if (seen.has(name)) continue
    seen.add(name)
    distros.push(name)
  }
  return distros
}

/**
 * Whether a path exists as a regular, non-empty file.
 * Zero-byte WindowsApps entries are App Execution Aliases, not the real binary.
 * @param {string} path - absolute candidate.
 * @param {object} [fsOps] - injectable filesystem operations for tests.
 * @param {string} [platform] - target platform.
 * @returns {Promise<boolean>} true when the path can be launched.
 */
export async function isExecutableFile(path, fsOps = {}, platform = process.platform) {
  if (typeof path !== 'string' || path === '') return false
  try {
    if (platform !== 'win32') {
      await (fsOps.access ?? access)(path, fsConstants.X_OK)
      const info = await (fsOps.stat ?? stat)(path)
      return info.isFile()
    }
    const info = await (fsOps.stat ?? stat)(path)
    if (!info.isFile()) return false
    // App Execution Aliases under WindowsApps are zero-byte reparse points.
    return info.size > 0
  } catch {
    return false
  }
}

/**
 * Resolve one candidate to a directly launchable path.
 *
 * Windows App Execution Aliases under `WindowsApps` are symlinks to a
 * version-specific package directory. `stat()` on the alias can fail with
 * EACCES even though the target is readable, so resolve the link first.
 * @param {string} path - candidate path.
 * @param {object} context - detection context.
 * @returns {Promise<string | null>} real executable path or null.
 */
export async function resolveExecutable(path, context) {
  if (typeof path !== 'string' || path === '') return null
  const { fsOps = {}, platform = process.platform } = context
  try {
    const info = await (fsOps.lstat ?? lstat)(path)
    if (info.isSymbolicLink()) {
      const target = await (fsOps.readlink ?? readlink)(path)
      const resolved = resolve(dirname(path), target)
      if (await isExecutableFile(resolved, fsOps, platform)) return resolved
    }
  } catch {
    /* A missing path or an unreadable reparse point falls through. */
  }
  if (await isExecutableFile(path, fsOps, platform)) return path
  return null
}

/**
 * Build PATH entries for a target environment.
 * @param {Record<string, string | undefined>} env - environment variables.
 * @param {string} platform - target platform.
 * @param {object} [fsOps] - injectable filesystem operations for tests.
 * @returns {Promise<string[]>} existing PATH directories.
 */
async function existingPathEntries(env, platform, fsOps = {}) {
  const raw = platform === 'win32' ? (env.PATH ?? env.Path ?? '') : (env.PATH ?? '')
  const separator = platform === 'win32' ? ';' : delimiter
  const seen = new Set()
  const entries = []
  const add = (entry) => {
    if (typeof entry !== 'string') return
    let value = entry.trim().replace(/^"(.*)"$/u, '$1')
    if (value === '') return
    if (!/^[A-Za-z]:[\\/]/u.test(value) && !value.startsWith('/') && !value.startsWith('\\\\')) {
      value = resolve(value)
    }
    const key = normalizeForCompare(value, platform)
    if (seen.has(key)) return
    seen.add(key)
    entries.push(value)
  }
  for (const entry of raw.split(separator)) add(entry)
  if (platform === 'win32' && typeof env.LOCALAPPDATA === 'string' && env.LOCALAPPDATA !== '') {
    add(join(env.LOCALAPPDATA, 'Microsoft', WINDOWS_APPS))
  }
  const result = []
  for (const entry of entries) {
    try {
      const info = await (fsOps.stat ?? stat)(entry)
      if (info.isDirectory()) result.push(entry)
    } catch {
      /* A missing PATH entry is normal. */
    }
  }
  return result
}

/**
 * Path extensions to try for one bare executable name.
 * @param {string} name - bare executable name.
 * @param {string} platform - target platform.
 * @param {Record<string, string | undefined>} env - environment variables.
 * @returns {string[]} extensions in preference order.
 */
function executableExtensions(name, platform, env) {
  if (platform !== 'win32') return ['']
  if (extname(name) !== '') return ['']
  const fromEnv = typeof env.PATHEXT === 'string'
    ? env.PATHEXT.split(';').map((item) => item.trim().toLowerCase()).filter((item) => item.startsWith('.'))
    : []
  const extensions = []
  for (const item of [...WINDOWS_EXTENSIONS, ...fromEnv]) {
    if (!extensions.includes(item)) extensions.push(item)
  }
  return extensions
}

/**
 * Find one executable by bare name on PATH.
 * @param {string} name - executable name, with or without extension.
 * @param {object} context - detection context.
 * @param {(path: string) => boolean} [accept] - optional target gate; a
 *   rejected executable lets the lookup continue with the next candidate.
 * @returns {Promise<string | null>} absolute path or null.
 */
async function findOnPath(name, context, accept) {
  const { env, platform, fsOps, pathEntries } = context
  if (typeof name !== 'string' || name.trim() === '') return null
  const directories = pathEntries ?? await existingPathEntries(env, platform, fsOps)
  const extensions = executableExtensions(name, platform, env)
  for (const directory of directories) {
    for (const extension of extensions) {
      const candidate = join(directory, `${name}${extension}`)
      const resolved = await resolveExecutable(candidate, context)
      if (resolved !== null && (typeof accept !== 'function' || accept(resolved))) return resolved
    }
  }
  return null
}

/**
 * Lower-case executable stem used to verify a resolved shell target.
 * @param {string} path - executable path.
 * @returns {string} file name without a Windows executable suffix.
 */
function executableStem(path) {
  if (typeof path !== 'string' || path === '') return ''
  const base = path.slice(Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')) + 1)
  return base.replace(/\.(?:exe|cmd|bat|com)$/iu, '').toLowerCase()
}

/**
 * Whether a resolved executable is actually bash rather than its launcher.
 *
 * A Windows App Execution Alias named `bash.exe` can resolve to the WSL
 * launcher `wsl.exe`; that is not a bash binary, and launching it with `-i`
 * fails. Checking the resolved target's name also keeps a real `bash` or
 * `/bin/bash` accepted.
 * @param {string} path - resolved executable path.
 * @returns {boolean} true when the executable itself is bash.
 */
function isBashExecutable(path) {
  return executableStem(path) === 'bash'
}

/**
 * Check one absolute candidate.
 * @param {string | undefined} candidate - candidate path.
 * @param {object} context - detection context.
 * @returns {Promise<string | null>} the path when executable, otherwise null.
 */
async function firstExecutable(candidate, context) {
  if (typeof candidate !== 'string' || candidate === '') return null
  return await isExecutableFile(candidate, context.fsOps, context.platform) ? candidate : null
}

/**
 * Resolve PowerShell 7 from PATH, the WindowsApps package directory, or the
 * standard install directories. The WindowsApps path is version-specific, so
 * it is re-resolved on every discovery.
 * @param {object} context - detection context.
 * @returns {Promise<{ path: string, name: string, args: string[] }[]>} profiles.
 */
async function discoverPowerShell(context) {
  const { env, platform, fsOps } = context
  if (platform !== 'win32') return []
  const found = []

  const fromPath = await findOnPath('pwsh', context)
  if (fromPath !== null) found.push({ path: fromPath, name: 'PowerShell 7', args: ['-NoLogo'] })

  if (platform === 'win32') {
    const roots = new Set()
    for (const root of programFilesRoots(env)) {
      roots.add(join(root, WINDOWS_APPS))
    }
    for (const root of roots) {
      let entries = []
      try {
        entries = await (fsOps.readdir ?? readdir)(root, { withFileTypes: true })
      } catch {
        continue
      }
      const packages = entries
        .filter((entry) => entry.isDirectory() && /^Microsoft\.PowerShell_/iu.test(entry.name))
        .map((entry) => {
          const match = entry.name.match(/^Microsoft\.PowerShell_(\d+(?:\.\d+)*)_(?:x64|arm64|arm)_/iu)
          return match === null ? null : { name: entry.name, version: match[1] }
        })
        .filter((entry) => entry !== null)
        .sort((left, right) => compareVersions(right.version, left.version))
      for (const pkg of packages) {
        const candidate = join(root, pkg.name, 'pwsh.exe')
        const resolved = await resolveExecutable(candidate, context)
        if (resolved !== null) {
          found.push({ path: resolved, name: 'PowerShell 7', args: ['-NoLogo'] })
          break
        }
      }
    }

    for (const root of programFilesRoots(env)) {
      for (const [directory, name] of [
        ['7', 'PowerShell 7'],
        ['7-preview', 'PowerShell 7 Preview'],
        ['6', 'PowerShell 6'],
      ]) {
        const candidate = join(root, 'PowerShell', directory, 'pwsh.exe')
        const resolved = await resolveExecutable(candidate, context)
        if (resolved !== null) found.push({ path: resolved, name, args: ['-NoLogo'] })
      }
    }

    const preview = await findOnPath('pwsh-preview', context)
    if (preview !== null) found.push({ path: preview, name: 'PowerShell 7 Preview', args: ['-NoLogo'] })
  }

  return found
}

/**
 * Name a bash executable from the installation it belongs to.
 * @param {string} path - bash path.
 * @returns {string} display name.
 */
export function bashDisplayName(path) {
  const value = path.toLowerCase()
  if (value.includes('\\git\\') || value.includes('/git/') || value.includes('git for windows')) return 'Git Bash'
  if (value.includes('msys64') || value.includes('msys32') || value.includes('\\msys\\')) return 'MSYS2 Bash'
  if (value.includes('cygwin')) return 'Cygwin Bash'
  return 'Bash'
}

/**
 * Resolve Git Bash, MSYS2, Cygwin or a plain bash on PATH.
 * @param {object} context - detection context.
 * @returns {Promise<{ path: string, name: string, args: string[] }[]>} profiles.
 */
async function discoverBash(context) {
  const { env, platform, fsOps } = context
  const found = []
  const seen = new Set()
  const push = (path) => {
    const key = normalizeForCompare(path, platform)
    if (seen.has(key)) return
    seen.add(key)
    found.push({ path, name: bashDisplayName(path), args: ['-i'] })
  }
  const pushExecutable = async (candidate) => {
    const resolved = await resolveExecutable(candidate, context)
    if (resolved !== null && isBashExecutable(resolved)) push(resolved)
  }

  if (platform === 'win32') {
    const git = await findOnPath('git', context)
    if (git !== null) {
      const gitDirectory = dirname(git)
      for (const relative of [
        join('..', 'bin', 'bash.exe'),
        join('..', 'usr', 'bin', 'bash.exe'),
        join('..', '..', 'bin', 'bash.exe'),
      ]) {
        await pushExecutable(resolve(gitDirectory, relative))
      }
    }

    for (const root of programFilesRoots(env)) {
      for (const candidate of [
        join(root, 'Git', 'bin', 'bash.exe'),
        join(root, 'Git', 'usr', 'bin', 'bash.exe'),
      ]) {
        await pushExecutable(candidate)
      }
    }
    if (typeof env.LOCALAPPDATA === 'string' && env.LOCALAPPDATA !== '') {
      for (const candidate of [
        join(env.LOCALAPPDATA, 'Programs', 'Git', 'bin', 'bash.exe'),
        // Windows' WSL app execution alias. The target-name gate above drops
        // it when it resolves to wsl.exe; a real bash behind the name is kept.
        join(env.LOCALAPPDATA, 'Microsoft', 'WindowsApps', 'bash.exe'),
      ]) {
        await pushExecutable(candidate)
      }
    }
    if (typeof env.SystemDrive === 'string' && env.SystemDrive !== '') {
      for (const candidate of [
        join(env.SystemDrive, 'msys64', 'usr', 'bin', 'bash.exe'),
        join(env.SystemDrive, 'msys32', 'usr', 'bin', 'bash.exe'),
        join(env.SystemDrive, 'cygwin64', 'bin', 'bash.exe'),
        join(env.SystemDrive, 'cygwin', 'bin', 'bash.exe'),
      ]) {
        await pushExecutable(candidate)
      }
    }
    const fromPath = await findOnPath('bash', context, isBashExecutable)
    if (fromPath !== null && !/[\\/]windows[\\/]system32[\\/]bash\.exe$/iu.test(fromPath)) push(fromPath)
  } else {
    const fromPath = await findOnPath('bash', context, isBashExecutable)
    if (fromPath !== null) push(fromPath)
  }

  return found
}

/**
 * Resolve Nushell from PATH or its standard install directories.
 * @param {object} context - detection context.
 * @returns {Promise<{ path: string, name: string, args: string[] }[]>} profiles.
 */
async function discoverNushell(context) {
  const { env, platform, fsOps } = context
  const found = []
  const fromPath = await findOnPath('nu', context)
  if (fromPath !== null) found.push({ path: fromPath, name: 'Nushell', args: ['-i'] })
  if (platform === 'win32') {
    for (const root of programFilesRoots(env)) {
      const candidate = join(root, 'nu', 'bin', 'nu.exe')
      const resolved = await resolveExecutable(candidate, context)
      if (resolved !== null) found.push({ path: resolved, name: 'Nushell', args: ['-i'] })
    }
    if (typeof env.LOCALAPPDATA === 'string' && env.LOCALAPPDATA !== '') {
      const candidate = join(env.LOCALAPPDATA, 'Programs', 'nu', 'bin', 'nu.exe')
      const resolved = await resolveExecutable(candidate, context)
      if (resolved !== null) found.push({ path: resolved, name: 'Nushell', args: ['-i'] })
    }
    if (typeof env.USERPROFILE === 'string' && env.USERPROFILE !== '') {
      const candidate = join(env.USERPROFILE, '.cargo', 'bin', 'nu.exe')
      const resolved = await resolveExecutable(candidate, context)
      if (resolved !== null) found.push({ path: resolved, name: 'Nushell', args: ['-i'] })
    }
  } else {
    for (const candidate of ['/usr/local/bin/nu', '/opt/homebrew/bin/nu', '/usr/bin/nu']) {
      const resolved = await resolveExecutable(candidate, context)
      if (resolved !== null) found.push({ path: resolved, name: 'Nushell', args: ['-i'] })
    }
  }
  return found
}

/**
 * Default WSL list runner.
 * @param {string} wslPath - wsl.exe path.
 * @returns {Promise<Buffer>} stdout, or an empty buffer on failure.
 */
function runWslList(wslPath) {
  return new Promise((resolvePromise) => {
    execFile(
      wslPath,
      ['--list', '--quiet'],
      { timeout: WSL_TIMEOUT_MS, windowsHide: true, maxBuffer: 1024 * 1024, encoding: 'buffer' },
      (error, stdout) => {
        if (error !== null) resolvePromise(Buffer.alloc(0))
        else resolvePromise(Buffer.isBuffer(stdout) ? stdout : Buffer.from(stdout ?? ''))
      },
    )
  })
}

/**
 * Resolve WSL distributions. WSL itself is a launcher, not a shell, and DSH's
 * terminal creation selects a shell by path only. One entry is therefore
 * returned: a named distribution (with `-d`) when it is the only one, or a
 * neutral `WSL` entry that starts the default distribution when several exist.
 * @param {object} context - detection context.
 * @returns {Promise<{ path: string, name: string, args: string[] }[]>} profiles.
 */
async function discoverWsl(context) {
  const { env, platform, fsOps } = context
  if (platform !== 'win32') return []
  let wslPath = await findOnPath('wsl', context)
  if (wslPath === null && typeof env.SystemRoot === 'string' && env.SystemRoot !== '') {
    const candidate = join(env.SystemRoot, 'System32', 'wsl.exe')
    const resolved = await resolveExecutable(candidate, context)
    if (resolved !== null) wslPath = resolved
  }
  if (wslPath === null) return []
  const run = context.runWsl ?? runWslList
  let raw
  try {
    raw = await run(wslPath)
  } catch {
    return []
  }
  const distros = parseWslDistros(raw)
  if (distros.length === 0) return []
  // DSH 的终端创建请求只携带 shellPath，Host 按路径取第一个匹配并沿用该条目的
  // 启动参数（0.2.2-rc.1 `dsh-api-terminal-controller/lib/index.js` 的 create）。
  // 多个发行版共享同一个 wsl.exe 时无法区分，菜单里多出来的行会错误地启动第一个
  // 匹配的发行版；因此只补充一个条目：
  // - 只有一个发行版时保留名称并用 `-d <distro>` 明确选择它；
  // - 有多个发行版时退回不带参数的 `WSL`，启动默认发行版，避免误导。
  if (distros.length === 1) {
    return [{ path: wslPath, name: `WSL: ${distros[0]}`, args: ['-d', distros[0]] }]
  }
  return [{ path: wslPath, name: 'WSL', args: [] }]
}

/**
 * Discover every shell this package adds to the stock menu.
 * Errors from one family never prevent the other families from being reported.
 * @param {object} [options] - discovery options (mostly for tests).
 * @param {string} [options.platform] - target platform, default host platform.
 * @param {Record<string, string | undefined>} [options.env] - environment, default process.env.
 * @param {object} [options.fsOps] - injectable fs operations.
 * @param {(wslPath: string) => Promise<string | Buffer>} [options.runWsl] - WSL list runner.
 * @param {string[]} [options.pathEntries] - pre-resolved PATH entries.
 * @returns {Promise<{ path: string, name: string, args: string[] }[]>} discovered profiles.
 */
export async function detectInstalledShells(options = {}) {
  const platform = options.platform ?? process.platform
  const env = options.env ?? process.env
  const fsOps = options.fsOps ?? {}
  const context = {
    platform,
    env,
    fsOps,
    pathEntries: options.pathEntries,
    runWsl: options.runWsl,
  }
  if (context.pathEntries === undefined) {
    try {
      context.pathEntries = await existingPathEntries(env, platform, fsOps)
    } catch {
      context.pathEntries = []
    }
  }

  const groups = [
    () => discoverPowerShell(context),
    () => discoverBash(context),
    () => discoverNushell(context),
    () => discoverWsl(context),
  ]
  const found = []
  const seen = new Set()
  const seenNames = new Set()
  for (const group of groups) {
    let profiles = []
    try {
      profiles = await group()
    } catch {
      profiles = []
    }
    for (const profile of profiles) {
      if (profile === null || typeof profile.path !== 'string' || profile.path === '') continue
      const args = Array.isArray(profile.args) ? profile.args.filter((arg) => typeof arg === 'string') : []
      // WSL distributions share one wsl.exe launcher and differ by args, so
      // the path alone is not a unique identity.
      const key = `${normalizeForCompare(profile.path, platform)}\u0000${args.join('\u0000')}`
      if (seen.has(key)) continue
      const name = typeof profile.name === 'string' && profile.name !== '' ? profile.name : profile.path
      // Prefer the first install of a given shell family; two PowerShell 7
      // directories should not produce two identical menu rows.
      if (seenNames.has(name)) continue
      seen.add(key)
      seenNames.add(name)
      found.push({ path: profile.path, name, args })
    }
  }
  return found
}

/**
 * Merge discovered profiles after the stock Host result.
 * The first stock entry (the default shell) always stays first; duplicate
 * paths are removed; the total is bounded so the menu stays usable.
 * @param {Array<{ path: string, name: string, args: string[] }>} stock - Host result.
 * @param {Array<{ path: string, name: string, args: string[] }>} extras - detected profiles.
 * @param {number} [limit] - maximum number of entries.
 * @param {string} [platform] - target platform for path comparison.
 * @returns {Array<{ path: string, name: string, args: string[] }>} merged profiles.
 */
export function mergeShells(stock, extras, limit = 12, platform = process.platform) {
  const output = []
  const seen = new Set()
  const push = (profile) => {
    if (profile === null || typeof profile !== 'object') return
    if (typeof profile.path !== 'string' || profile.path === '') return
    const args = Array.isArray(profile.args) ? profile.args.filter((arg) => typeof arg === 'string') : []
    // Same launcher with different args is a different launch choice (WSL).
    const key = `${normalizeForCompare(profile.path, platform)}\u0000${args.join('\u0000')}`
    if (seen.has(key)) return
    seen.add(key)
    output.push({
      path: profile.path,
      name: typeof profile.name === 'string' && profile.name !== '' ? profile.name : profile.path,
      args,
    })
  }
  if (Array.isArray(stock)) for (const profile of stock) push(profile)
  if (Array.isArray(extras)) {
    for (const profile of extras) {
      if (output.length >= limit) break
      push(profile)
    }
  }
  return output.slice(0, limit)
}
