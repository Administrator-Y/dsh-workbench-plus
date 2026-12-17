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

function main() {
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
    const markers = ['installPopoverPlacementFollower', 'popoverShouldShow', ':has(> [data-slot-item] > .wbp-bar)', 'barPopoverPlacement(', 'ResetHeightGlyph', 'SidebarSettings', 'syncShellEnabled', 'wbp-customPalette', 'customPaletteVars']
    const absent = markers.filter((marker) => !client.includes(marker))
    if (absent.length > 0) { fail(`installed client.js is missing expected current code: ${absent.join(', ')}`); return }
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
