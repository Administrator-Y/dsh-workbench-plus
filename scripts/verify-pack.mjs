#!/usr/bin/env node
/**
 * Release dry run: pack the plugin, check what goes into the tarball, and
 * install that tarball into a throwaway project. Nothing is published.
 *
 * Complements the unit + real-browser tests: a green suite can still ship a
 * package that misses `files` (for example `skills/`) or includes test/debug
 * material. Run through `npm run verify:pack`.
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const npmCli = process.env.npm_execpath
const REQUIRED = [
  'package.json',
  'lib/client.js',
  'lib/index.js',
  'lib/config.js',
  'lib/shells.js',
  'cordis.patch.yml',
  'locale/en.json',
  'locale/zh.json',
  'skills/local-file-links.md',
  'README.md',
  'README.zh.md',
  'CHANGELOG.md',
  'LICENSE',
  'docs/README.md',
]
const FORBIDDEN_PREFIXES = ['test/', 'scripts/', 'assets/', 'dist/', 'node_modules/', '.github/']

/** Run the user's npm CLI without relying on shell quoting. */
function npm(args, cwd) {
  const options = { cwd, encoding: 'utf8', timeout: 180_000 }
  if (npmCli) return spawnSync(process.execPath, [npmCli, ...args], options)
  return spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', args, { ...options, shell: process.platform === 'win32' })
}

function fail(message) {
  console.error(`verify-pack: ${message}`)
  process.exitCode = 1
}

/** Upstream market (`probe-screenshots.mjs`) accepts at most this many shots. */
const MAX_MARKET_SCREENSHOTS = 8

/**
 * Read PNG dimensions from the IHDR chunk, or null when the file is not a PNG.
 * @param {string} file - absolute path.
 * @returns {{ width: number, height: number } | null} dimensions.
 */
function pngSize(file) {
  try {
    const fd = fs.openSync(file, 'r')
    const header = Buffer.alloc(24)
    try { fs.readSync(fd, header, 0, header.length, 0) } finally { fs.closeSync(fd) }
    for (const [index, byte] of [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].entries()) {
      if (header[index] !== byte) return null
    }
    if (header.toString('latin1', 12, 16) !== 'IHDR') return null
    const width = header.readUInt32BE(16)
    const height = header.readUInt32BE(20)
    return width > 0 && height > 0 ? { width, height } : null
  } catch {
    return null
  }
}

/**
 * Validate the repository-only plugin-market assets before releasing.
 *
 * The upstream market reads `screenshots.json` from our own repo and requires
 * 1-8 existing PNG paths relative to the file; anything more makes the whole
 * screenshot set a "problem" (zero screenshots shown). It also needs the
 * 180x180 icon the entry points at. `verify-pack` runs in CI, so checking here
 * blocks a push/PR before the nightly build sees a broken listing.
 * @returns {boolean} true when every market asset check passes.
 */
function checkMarketAssets() {
  const problems = []
  const manifestPath = path.join(ROOT, 'screenshots.json')
  let list = null
  try {
    const doc = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    list = Array.isArray(doc) ? doc : (doc && Array.isArray(doc.screenshots) ? doc.screenshots : null)
  } catch (error) {
    problems.push(`screenshots.json cannot be read as JSON: ${error.message}`)
  }
  if (list === null) {
    if (problems.length === 0) problems.push('screenshots.json must be an array or {"screenshots": [...]}')
  } else {
    if (list.length < 1 || list.length > MAX_MARKET_SCREENSHOTS) {
      problems.push(`screenshots.json declares ${list.length} images; the upstream cap is ${MAX_MARKET_SCREENSHOTS}`)
    }
    const declared = new Set()
    list.forEach((entry, index) => {
      if (typeof entry !== 'string' || entry.trim() === '') {
        problems.push(`screenshots[${index}] is not a non-empty path`)
        return
      }
      if (path.isAbsolute(entry) || entry.startsWith('/') || entry.includes('\\') || entry.split('/').includes('..')) {
        problems.push(`screenshots[${index}] must be a relative forward-slash path inside the repository: ${entry}`)
        return
      }
      if (declared.has(entry)) {
        problems.push(`screenshots.json repeats ${entry}`)
        return
      }
      declared.add(entry)
      const file = path.join(ROOT, entry)
      if (!fs.existsSync(file) || !fs.statSync(file).isFile()) {
        problems.push(`screenshot file is missing: ${entry}`)
        return
      }
      if (pngSize(file) === null) problems.push(`screenshot is not a valid PNG: ${entry}`)
    })
    const onDisk = fs.readdirSync(path.join(ROOT, 'assets'))
      .filter((name) => /^screenshot-.*\.png$/u.test(name))
      .map((name) => `assets/${name}`)
    const orphans = onDisk.filter((file) => !declared.has(file))
    if (orphans.length > 0) problems.push(`unreferenced screenshot assets: ${orphans.join(', ')}`)
  }

  const icon = pngSize(path.join(ROOT, 'assets', 'icon-180.png'))
  if (icon === null) problems.push('assets/icon-180.png is missing or not a valid PNG')
  else if (icon.width !== 180 || icon.height !== 180) problems.push(`assets/icon-180.png is ${icon.width}x${icon.height}; the market card icon must be 180x180`)

  try {
    const entry = fs.readFileSync(path.join(ROOT, 'marketplace-entry.yml'), 'utf8')
    if (!entry.includes('assets/icon-180.png')) problems.push('marketplace-entry.yml icon does not reference assets/icon-180.png')
    if (!/^category:\s*\S+/mu.test(entry)) problems.push('marketplace-entry.yml is missing category')
  } catch (error) {
    problems.push(`marketplace-entry.yml cannot be read: ${error.message}`)
  }

  if (problems.length > 0) {
    for (const problem of problems) fail(`market assets: ${problem}`)
    return false
  }
  console.log(`market assets: ${list.length} screenshots (cap ${MAX_MARKET_SCREENSHOTS}), all valid PNGs; icon 180x180; no unreferenced screenshots`)
  return true
}

function main() {
  if (!checkMarketAssets()) return
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'))
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'wbp-verify-pack-'))
  try {
    const packed = npm(['pack', '--json', '--pack-destination', work], ROOT)
    if (packed.status !== 0) {
      fail(`npm pack failed:\n${packed.stderr || packed.stdout}`)
      return
    }
    let report
    try {
      report = JSON.parse(packed.stdout.slice(packed.stdout.indexOf('[')))
    } catch {
      fail(`could not parse npm pack JSON:\n${packed.stdout}`)
      return
    }
    const entry = report[0]
    if (!entry?.files?.length) { fail('npm pack reported no files'); return }
    const names = new Set(entry.files.map((file) => file.path.replaceAll('\\', '/')))
    const missing = REQUIRED.filter((file) => !names.has(file))
    const forbidden = [...names].filter((file) => FORBIDDEN_PREFIXES.some((prefix) => file.startsWith(prefix)))
    if (missing.length > 0) { fail(`tarball is missing required files: ${missing.join(', ')}`); return }
    if (forbidden.length > 0) { fail(`tarball contains development files: ${forbidden.slice(0, 10).join(', ')}`); return }
    if (names.has('screenshots.json')) { fail('screenshots.json is a repository asset and should not be published in the npm package'); return }
    console.log(`pack contents: ${names.size} files, all required files present, no test/script/asset material`)

    // Install from the tarball exactly as a user would (no scripts, no registry needed).
    const tarball = path.join(work, entry.filename)
    if (!fs.existsSync(tarball)) { fail(`npm pack did not create ${tarball}`); return }
    const consumer = path.join(work, 'consumer')
    fs.mkdirSync(consumer)
    fs.writeFileSync(path.join(consumer, 'package.json'), JSON.stringify({ name: 'wbp-pack-consumer', private: true, version: '1.0.0' }, null, 2))
    const installed = npm(['install', '--ignore-scripts', '--no-audit', '--no-fund', '--offline', '--no-package-lock', tarball], consumer)
    if (installed.status !== 0) {
      fail(`clean install from tarball failed:\n${installed.stderr || installed.stdout}`)
      return
    }
    const installedDir = path.join(consumer, 'node_modules', 'dsh-workbench-plus')
    const installedPkg = JSON.parse(fs.readFileSync(path.join(installedDir, 'package.json'), 'utf8'))
    if (installedPkg.name !== pkg.name || installedPkg.version !== pkg.version) {
      fail(`installed package identity mismatch: got ${installedPkg.name}@${installedPkg.version}, expected ${pkg.name}@${pkg.version}`)
      return
    }
    const client = fs.readFileSync(path.join(installedDir, 'lib', 'client.js'), 'utf8')
    // Strings as they appear in the shipped source (CSS quotes are escaped in
    // the javascript string literal).
    const markers = ['installPopoverPlacementFollower', 'popoverShouldShow', ':has(> [data-slot-item] > .wbp-bar)', 'barPopoverPlacement(', 'createDockSideControl', 'data-wbp-dock-side', 'SidebarSettings', 'syncShellEnabled', 'wbp-customPalette', 'customPaletteVars']
    const absent = markers.filter((marker) => !client.includes(marker))
    if (absent.length > 0) { fail(`installed client.js is missing expected current code: ${absent.join(', ')}`); return }
    // 0.9.26 retires the More-tools docking rows; the built client must not
    // ship the old menu component or the guide-action registration id.
    const retired = ['DockMenuItem', 'ResetHeightGlyph', 'workbench-plus-dock', 'sidebar.right.tab.guide.actions']
    const lingering = retired.filter((marker) => client.includes(marker))
    if (lingering.length > 0) { fail(`installed client.js still ships retired menu code: ${lingering.join(', ')}`); return }
    console.log(`clean install: ${installedPkg.name}@${installedPkg.version} from ${entry.filename} (${entry.files.length} files, ${entry.size} bytes)`)

    const dry = npm(['pack', '--dry-run', '--json'], ROOT)
    if (dry.status !== 0) { fail(`npm pack --dry-run failed:\n${dry.stderr || dry.stdout}`); return }
    console.log('pack dry run: ok')
  } finally {
    for (let attempt = 0; attempt < 20; attempt += 1) {
      try { fs.rmSync(work, { recursive: true, force: true }); break } catch { spawnSync(process.execPath, ['-e', 'setTimeout(() => {}, 100)']) }
    }
  }
}

main()
