import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { readFileSync } from 'node:fs'
import { lstat, mkdir, mkdtemp, readlink, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import {
  bashDisplayName,
  detectInstalledShells,
  mergeShells,
  normalizeForCompare,
  parseWslDistros,
} from '../lib/shells.js'
import { createShellDiscovery, installShellDiscovery } from '../lib/index.js'

/** @type {string} */
let root

before(async () => {
  root = await mkdtemp(join(tmpdir(), 'dsh-workbench-plus-'))
})

after(async () => {
  await rm(root, { recursive: true, force: true })
})

/**
 * Create a non-empty fake executable.
 * @param {string} path - destination.
 */
async function touchExe(path) {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, 'fake-executable')
}

/**
 * Mimic Cordis' traceable service proxy: every method read returns a fresh
 * shadow-method proxy, so `controller.shells === controller.shells` is false
 * while calls still reach the method installed on the raw target.
 * @param {object} target - raw controller instance.
 * @returns {object} traceable proxy.
 */
function traceableController(target) {
  return new Proxy(target, {
    get(object, property, receiver) {
      const value = Reflect.get(object, property, receiver)
      if (typeof property === 'symbol' || typeof value !== 'function') return value
      return new Proxy(value, {
        apply(method, thisArg, args) {
          return Reflect.apply(method, target, args)
        },
      })
    },
  })
}

describe('parseWslDistros', () => {
  it('decodes UTF-16LE output with BOM, blanks, duplicates and markdown markers', () => {
    const text = '\uFEFFUbuntu\r\n\r\n*Debian\r\nUbuntu\r\n'
    const raw = Buffer.from(text, 'utf16le')
    assert.deepEqual(parseWslDistros(raw), ['Ubuntu', 'Debian'])
  })

  it('accepts UTF-8 output and strips NUL bytes from a mis-decoded string', () => {
    assert.deepEqual(parseWslDistros('Ubuntu\nDebian\n'), ['Ubuntu', 'Debian'])
    assert.deepEqual(parseWslDistros('U\u0000b\u0000u\u0000n\u0000t\u0000u\u0000\n\u0000'), ['Ubuntu'])
  })

  it('drops headers and blank values', () => {
    assert.deepEqual(parseWslDistros('Windows Subsystem for Linux Distributions:\r\nUbuntu\r\n'), ['Ubuntu'])
    assert.deepEqual(parseWslDistros(''), [])
    assert.deepEqual(parseWslDistros(null), [])
  })
})

describe('path helpers', () => {
  it('normalizes Windows paths case-insensitively', () => {
    assert.equal(normalizeForCompare('C:\\Tools\\Bash.EXE', 'win32'), 'c:\\tools\\bash.exe')
    assert.equal(normalizeForCompare('/usr/bin/Bash', 'linux'), '/usr/bin/Bash')
  })

  it('names bash installations', () => {
    assert.equal(bashDisplayName('C:\\Program Files\\Git\\bin\\bash.exe'), 'Git Bash')
    assert.equal(bashDisplayName('C:\\msys64\\usr\\bin\\bash.exe'), 'MSYS2 Bash')
    assert.equal(bashDisplayName('C:\\cygwin64\\bin\\bash.exe'), 'Cygwin Bash')
    assert.equal(bashDisplayName('/bin/bash'), 'Bash')
  })
})

describe('detectInstalledShells', () => {
  it('appends PowerShell 7, Git Bash, Nushell and one WSL entry', async () => {
    const base = join(root, 'detect')
    const programFiles = join(base, 'ProgramFiles')
    const localAppData = join(base, 'LocalAppData')
    const userProfile = join(base, 'User')
    const bin = join(base, 'bin')
    const gitCmd = join(base, 'tools', 'git', 'cmd')
    const gitBin = join(base, 'tools', 'git', 'bin')
    const windowsApps = join(programFiles, 'WindowsApps')
    const psPackage = join(windowsApps, 'Microsoft.PowerShell_7.6.9.0_x64__8wekyb3d8bbwe')
    await touchExe(join(psPackage, 'pwsh.exe'))
    await touchExe(join(gitCmd, 'git.exe'))
    await touchExe(join(gitBin, 'bash.exe'))
    await touchExe(join(bin, 'nu.exe'))
    await touchExe(join(bin, 'wsl.exe'))

    const list = await detectInstalledShells({
      platform: 'win32',
      env: {
        PATH: [bin, gitCmd].join(';'),
        PATHEXT: '.EXE;.CMD;.BAT',
        ProgramFiles: programFiles,
        ProgramW6432: programFiles,
        'ProgramFiles(x86)': programFiles,
        LOCALAPPDATA: localAppData,
        USERPROFILE: userProfile,
        SystemRoot: join(base, 'Windows'),
      },
      runWsl: async () => Buffer.from('\uFEFFUbuntu\r\nDebian\r\n', 'utf16le'),
    })

    assert.deepEqual(list.map((item) => item.name), ['PowerShell 7', 'Git Bash', 'Nushell', 'WSL'])
    assert.equal(list[0].args.join(' '), '-NoLogo')
    assert.equal(list[1].args.join(' '), '-i')
    assert.equal(list[2].args.join(' '), '-i')
    // Multiple distributions share one wsl.exe; DSH selects by path, so only one
    // neutral entry is offered and it launches the default distribution.
    assert.deepEqual(list[3].args, [])
    // The resolved package path is used, not a zero-byte alias.
    assert.match(list[0].path, /Microsoft\.PowerShell_7\.6\.9\.0_x64__8wekyb3d8bbwe[\\/]pwsh\.exe$/u)
  })

  it('keeps a single WSL distribution name and its -d argument', async () => {
    const base = join(root, 'wsl-single')
    const bin = join(base, 'bin')
    await touchExe(join(bin, 'wsl.exe'))
    const programFiles = join(base, 'ProgramFiles')
    const list = await detectInstalledShells({
      platform: 'win32',
      env: {
        PATH: bin,
        PATHEXT: '.EXE',
        ProgramFiles: programFiles,
        ProgramW6432: programFiles,
        'ProgramFiles(x86)': programFiles,
        LOCALAPPDATA: join(base, 'LocalAppData'),
        USERPROFILE: join(base, 'User'),
        SystemRoot: join(base, 'Windows'),
      },
      runWsl: async () => Buffer.from('\uFEFFUbuntu\r\n', 'utf16le'),
    })
    assert.deepEqual(list, [{ path: join(bin, 'wsl.exe'), name: 'WSL: Ubuntu', args: ['-d', 'Ubuntu'] }])
  })

  it('drops a WindowsApps bash.exe alias that resolves to wsl.exe', async () => {
    const base = join(root, 'bash-alias')
    const programFiles = join(base, 'ProgramFiles')
    const localAppData = join(base, 'LocalAppData')
    const windowsApps = join(localAppData, 'Microsoft', 'WindowsApps')
    const gitBin = join(base, 'Git', 'bin')
    const alias = join(windowsApps, 'bash.exe')
    const wslTarget = join(
      programFiles,
      'WindowsApps',
      'MicrosoftCorporationII.WindowsSubsystemForLinux_2.4.13.0_x64__8wekyb3d8bbwe',
      'wsl.exe',
    )
    const gitBash = join(gitBin, 'bash.exe')
    await mkdir(windowsApps, { recursive: true })
    await mkdir(programFiles, { recursive: true })
    await touchExe(gitBash)

    const same = (left, right) => normalizeForCompare(left, 'win32') === normalizeForCompare(right, 'win32')
    const fsOps = {
      async lstat(path, ...args) {
        if (same(path, alias)) return { isSymbolicLink: () => true }
        return lstat(path, ...args)
      },
      async readlink(path, ...args) {
        if (same(path, alias)) return wslTarget
        return readlink(path, ...args)
      },
      async stat(path, ...args) {
        if (same(path, wslTarget)) {
          return { isFile: () => true, isDirectory: () => false, isSymbolicLink: () => false, size: 1024 }
        }
        return stat(path, ...args)
      },
    }
    const list = await detectInstalledShells({
      platform: 'win32',
      env: {
        PATH: [windowsApps, gitBin].join(';'),
        PATHEXT: '.EXE;.CMD;.BAT;.COM',
        ProgramFiles: programFiles,
        ProgramW6432: programFiles,
        'ProgramFiles(x86)': programFiles,
        LOCALAPPDATA: localAppData,
        USERPROFILE: join(base, 'User'),
        SystemRoot: join(base, 'Windows'),
        SystemDrive: base,
      },
      fsOps,
      runWsl: async () => Buffer.alloc(0),
    })

    // The alias points at wsl.exe, so it must not become a "Bash" row. The
    // lookup must also keep walking PATH and find the real bash behind it.
    assert.deepEqual(list.map((item) => item.name), ['Git Bash'])
    assert.equal(list[0].path, gitBash)
    assert.equal(list[0].args.join(' '), '-i')
  })

  it('returns an empty list when the environment has no shells', async () => {
    const base = join(root, 'empty')
    const list = await detectInstalledShells({
      platform: 'win32',
      env: {
        PATH: join(base, 'bin'),
        PATHEXT: '.EXE',
        ProgramFiles: join(base, 'ProgramFiles'),
        ProgramW6432: join(base, 'ProgramFiles'),
        'ProgramFiles(x86)': join(base, 'ProgramFiles'),
        LOCALAPPDATA: join(base, 'LocalAppData'),
        USERPROFILE: join(base, 'User'),
        SystemRoot: join(base, 'Windows'),
      },
      runWsl: async () => Buffer.alloc(0),
    })
    assert.deepEqual(list, [])
  })
})

describe('mergeShells', () => {
  it('keeps the stock order and default first, then appends unique extras', () => {
    const stock = [
      { path: 'C:\\Windows\\System32\\cmd.exe', name: 'cmd.exe', args: [] },
      { path: 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe', name: 'powershell.exe', args: ['-NoLogo'] },
    ]
    const extras = [
      { path: 'C:\\Windows\\System32\\cmd.exe', name: 'cmd.exe (dup)', args: [] },
      { path: 'C:\\Program Files\\Git\\bin\\bash.exe', name: 'Git Bash', args: ['-i'] },
      { path: 'C:\\Program Files\\Git\\bin\\bash.exe', name: 'Git Bash (dup)', args: ['-i'] },
      { path: 'C:\\Program Files\\WindowsApps\\x\\pwsh.exe', name: 'PowerShell 7', args: ['-NoLogo'] },
    ]
    const merged = mergeShells(stock, extras, 12, 'win32')
    assert.equal(merged.length, 4)
    assert.equal(merged[0].path, stock[0].path)
    assert.equal(merged[1].path, stock[1].path)
    assert.equal(merged[2].name, 'Git Bash')
    assert.equal(merged[3].name, 'PowerShell 7')
  })

  it('respects the total limit and tolerates malformed input', () => {
    const merged = mergeShells(
      [{ path: 'a', name: 'A', args: [] }],
      [{ path: 'b', name: 'B', args: [] }, { path: 'c', name: 'C', args: [] }, null, { path: '' }],
      2,
      'win32',
    )
    assert.deepEqual(merged.map((item) => item.path), ['a', 'b'])
    assert.deepEqual(mergeShells(undefined, undefined), [])
  })
})

describe('createShellDiscovery', () => {
  it('caches successful probes and keeps the last result on failure', async () => {
    let calls = 0
    let time = 1_000
    const detect = async () => {
      calls += 1
      if (calls === 3) throw new Error('probe failed')
      return calls === 1
        ? [{ path: 'a', name: 'A', args: [] }]
        : [{ path: 'b', name: 'B', args: [] }]
    }
    const discovery = createShellDiscovery({ detect, ttl: 100, now: () => time, log: { info() {}, warn() {} } })

    assert.deepEqual((await discovery.read()).map((item) => item.name), ['A'])
    assert.equal(calls, 1)
    // Within TTL: cached.
    time = 1_050
    assert.deepEqual((await discovery.read()).map((item) => item.name), ['A'])
    assert.equal(calls, 1)
    // TTL expired: refresh.
    time = 1_200
    assert.deepEqual((await discovery.read()).map((item) => item.name), ['B'])
    assert.equal(calls, 2)
    // Failed refresh: keep B.
    time = 1_400
    assert.deepEqual((await discovery.read()).map((item) => item.name), ['B'])
    assert.equal(calls, 3)
  })
})

describe('installShellDiscovery', () => {
  const stock = [
    { path: 'C:\\Windows\\System32\\cmd.exe', name: 'cmd.exe', args: [] },
  ]
  const extras = [
    { path: 'C:\\Program Files\\Git\\bin\\bash.exe', name: 'Git Bash', args: ['-i'] },
  ]

  it('patches shells, merges extras, and restores the original method', async () => {
    const controller = { config: {}, shells: async () => stock }
    const original = controller.shells
    const restore = installShellDiscovery(controller, {
      discovery: { read: async () => extras },
      log: { info() {}, warn() {} },
      platform: 'win32',
    })
    const merged = await controller.shells({}, undefined)
    assert.deepEqual(merged.map((item) => item.name), ['cmd.exe', 'Git Bash'])

    restore()
    assert.equal(controller.shells, original)
    const afterRestore = await controller.shells({}, undefined)
    assert.deepEqual(afterRestore.map((item) => item.name), ['cmd.exe'])
  })

  it('restores through a Cordis-style traceable proxy that wraps every method read', async () => {
    const raw = { config: {}, shells: async () => stock }
    const original = raw.shells
    // Cordis returns a fresh shadow-method proxy from every read of a service
    // method, so controller.shells === controller.shells is false. A restore
    // that compares the two values never finds its own patch and leaves the
    // wrapper installed after the plugin has been disposed.
    const controller = traceableController(raw)
    assert.notEqual(controller.shells, controller.shells, 'proxy makes method identity unstable')

    const restore = installShellDiscovery(controller, {
      discovery: { read: async () => extras },
      log: { info() {}, warn() {} },
      platform: 'win32',
    })
    assert.equal(controller.shells.__dshWorkbenchPlus, true)
    assert.deepEqual(
      (await controller.shells({}, undefined)).map((item) => item.name),
      ['cmd.exe', 'Git Bash'],
    )

    restore()
    assert.equal(Object.getOwnPropertyDescriptor(raw, 'shells').value, original)
    assert.equal(Object.getOwnPropertyDescriptor(raw, Symbol.for('dsh-workbench-plus.shells')), undefined)
    assert.equal(Object.getOwnPropertyDescriptor(raw, Symbol.for('dsh-workbench-plus.stock-shells')), undefined)
    assert.deepEqual(
      (await controller.shells({}, undefined)).map((item) => item.name),
      ['cmd.exe'],
    )
  })

  it('deletes its own patch through a traceable proxy when the stock method lives on the prototype', async () => {
    class TerminalController {
      constructor() {
        this.config = {}
      }
      async shells() {
        return stock
      }
    }
    const raw = new TerminalController()
    const prototypeMethod = TerminalController.prototype.shells
    const controller = traceableController(raw)
    const restore = installShellDiscovery(controller, {
      discovery: { read: async () => extras },
      log: { info() {}, warn() {} },
      platform: 'win32',
    })
    assert.equal(Object.getOwnPropertyDescriptor(raw, 'shells').value.__dshWorkbenchPlus, true)
    assert.deepEqual(
      (await controller.shells({}, undefined)).map((item) => item.name),
      ['cmd.exe', 'Git Bash'],
    )

    restore()
    assert.equal(Object.getOwnPropertyDescriptor(raw, 'shells'), undefined)
    assert.equal(raw.shells, prototypeMethod)
    assert.equal(Object.getOwnPropertyDescriptor(raw, Symbol.for('dsh-workbench-plus.shells')), undefined)
    assert.equal(Object.getOwnPropertyDescriptor(raw, Symbol.for('dsh-workbench-plus.stock-shells')), undefined)
    assert.deepEqual(
      (await controller.shells({}, undefined)).map((item) => item.name),
      ['cmd.exe'],
    )
  })

  it('serves the untouched upstream list while its switch is off and follows live changes', async () => {
    // The switch is checked on every call, so the browser can turn terminal
    // auto-detection off/on without a remount. With it off the wrapper must not
    // even run discovery and must return exactly what the upstream method
    // returns (other plugins' wrappers included), never removing their entries.
    let mode = 'on'
    let reads = 0
    const controller = { config: {}, shells: async () => stock }
    const restore = installShellDiscovery(controller, {
      discovery: { read: async () => { reads += 1; return extras } },
      enabled: () => {
        if (mode === 'throw') throw new Error('config unreadable')
        return mode === 'on'
      },
      log: { info() {}, warn() {} },
      platform: 'win32',
    })

    let list = await controller.shells({}, undefined)
    assert.deepEqual(list.map((item) => item.name), ['cmd.exe', 'Git Bash'])
    assert.equal(reads, 1)

    mode = 'off'
    list = await controller.shells({}, undefined)
    assert.deepEqual(list.map((item) => item.name), ['cmd.exe'], 'stock list only while off')
    assert.equal(reads, 1, 'discovery is skipped entirely while off')

    mode = 'throw'
    list = await controller.shells({}, undefined)
    assert.deepEqual(list.map((item) => item.name), ['cmd.exe'], 'an unreadable switch fails open to stock')
    assert.equal(reads, 1)

    mode = 'on'
    list = await controller.shells({}, undefined)
    assert.deepEqual(list.map((item) => item.name), ['cmd.exe', 'Git Bash'], 'switching back on merges again')
    assert.equal(reads, 2)

    restore()
  })

  it('is wired to the live shellEnabled config by the Host entry', () => {
    const source = readFileSync(new URL('../lib/index.js', import.meta.url), 'utf8')
    assert.match(source, /enabled: \(\) => shellEnabledOf\(config\)/u, 'apply passes a live predicate')
    assert.match(source, /if \(!shellEnabledOf\(config\)\)/u, 'boot logs when the feature is off')
    assert.match(source, /export \{ Config, LINK_ENABLED_FIELD, SHELL_ENABLED_FIELD, linkEnabledOf, shellEnabledOf \}/u)
  })

  it('replaces a stale patch instead of stacking wrappers', async () => {
    const controller = { config: {}, shells: async () => stock }
    const original = controller.shells
    const first = installShellDiscovery(controller, {
      discovery: { read: async () => extras },
      log: { info() {}, warn() {} },
      platform: 'win32',
    })
    const second = installShellDiscovery(controller, {
      discovery: { read: async () => extras },
      log: { info() {}, warn() {} },
      platform: 'win32',
    })
    assert.equal(controller.shells.__dshWorkbenchPlus, true, 'the second install is the active patch')
    const merged = await controller.shells({}, undefined)
    assert.deepEqual(merged.map((item) => item.name), ['cmd.exe', 'Git Bash'])
    second()
    // The second installer restored the first patch before installing its own;
    // disposing the second must therefore leave the original method in charge.
    assert.equal(controller.shells, original)
    assert.equal(controller.shells.__dshWorkbenchPlus, undefined)
    first()
    assert.equal(controller.shells, original, 'the already-disposed first installer is a no-op')
  })

  it('restores an inherited method by deleting the own property', async () => {
    const prototype = { shells: async () => stock }
    const controller = Object.create(prototype)
    const restore = installShellDiscovery(controller, {
      discovery: { read: async () => extras },
      log: { info() {}, warn() {} },
      platform: 'win32',
    })
    assert.equal(typeof controller.shells, 'function')
    restore()
    assert.equal(Object.prototype.hasOwnProperty.call(controller, 'shells'), false)
    assert.equal(controller.shells, prototype.shells)
  })
})
