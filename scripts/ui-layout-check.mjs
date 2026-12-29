#!/usr/bin/env node
/**
 * Real-browser layout regression for the workbench-plus sidebar status bar.
 *
 * The 0.9.19 (popover row dots ignored the palette) and 0.9.20 (footer squeezed
 * when cost-meter was disabled) bugs were pure CSS / flex-layout regressions
 * that the Node-only unit tests cannot see. This check renders the real
 * `BAR_CSS` from lib/client.js in headless Chrome / Chromium alongside layout
 * fixtures extracted from DSH 0.3 and the installed peer footer plugins, and
 * asserts computed styles and geometry for:
 *
 *   - footer without cost-meter (wide, filled + glyph styles)
 *   - footer with cost-meter active (its wrapping rule present)
 *   - collapsed sidebar rail (our guarded :has() rule must not fire)
 *   - palette / style propagation into chips and popover row markers
 *
 * Usage: npm run test:ui
 * Set WBP_CHROME_PATH (or CHROME_PATH) if Chrome is installed elsewhere.
 */
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const UI_FIXTURES = path.join(ROOT, 'test', 'fixtures', 'ui')
const KEEP = process.argv.includes('--keep')
const VERBOSE = process.argv.includes('--verbose')
const SCREENSHOT_INDEX = process.argv.indexOf('--screenshot')
const SCREENSHOT = SCREENSHOT_INDEX >= 0 ? process.argv[SCREENSHOT_INDEX + 1] : null

/** Read a fixture file as UTF-8. */
function read(file) {
  return fs.readFileSync(path.join(UI_FIXTURES, file), 'utf8')
}

/** Resolve the repository's real status-bar stylesheet without starting DSH. */
async function loadBarCss() {
  let definition
  const previousWindow = globalThis.window
  globalThis.window = { __ModuleLoader__: { load(value) { definition = value } } }
  try {
    await import(`${pathToFileURL(path.join(ROOT, 'lib', 'client.js')).href}?ui-layout-check=${Date.now()}`)
  } finally {
    if (previousWindow === undefined) delete globalThis.window
    else globalThis.window = previousWindow
  }
  if (definition === undefined) throw new Error('lib/client.js did not register a ModuleLoader definition')
  const react = {
    Fragment: Symbol('ui-layout-check.fragment'),
    createElement() { return null },
    useRef: () => ({ current: null }),
    useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
    useEffect() {},
  }
  const client = definition.factory((name) => {
    if (name === 'react') return react
    if (name === '@deepseek-ai/dsh-client-ui-primitives') return { MenuItemButton() {} }
    throw new Error(`unexpected client module: ${name}`)
  })
  const css = client?.__internals?.BAR_CSS
  const dockCss = client?.__internals?.DOCK_CSS
  if (typeof css !== 'string' || css.length < 1_000) throw new Error('BAR_CSS missing from lib/client.js internals')
  if (typeof dockCss !== 'string' || dockCss.length < 1_000) throw new Error('DOCK_CSS missing from lib/client.js internals')
  return `${dockCss}\n${css}`
}

const CHIP_LABELS = { awaiting: '待确认', failed: '失败', unread: '未读', running: '运行中', today: '今日' }
const CHIP_COUNTS = { awaiting: 2, failed: 1, unread: 2, running: 1, today: 5 }

/** The same spinner markup the client renders inside a running glyph. */
function spinnerSpans() {
  return '<span class="wbp-glyphTrack"></span><span class="wbp-glyphRotor">'
    + '<span class="wbp-glyphClip" data-side="left"><span class="wbp-glyphArc"></span></span>'
    + '<span class="wbp-glyphClip" data-side="right"><span class="wbp-glyphArc"></span></span>'
    + '</span>'
}

function chipHtml(key, style) {
  const glyph = key === 'running' ? spinnerSpans() : ''
  return `<button type="button" class="wbp-chip" data-chip="${key}">`
    + `<span class="wbp-glyph" data-glyph="${key}" aria-hidden="true">${glyph}</span>`
    + `<span class="wbp-chipLabel">${CHIP_LABELS[key]}</span>`
    + `<span class="wbp-chipCount"><span>${CHIP_COUNTS[key]}</span></span>`
    + '</button>'
}

const CUSTOM_BROWSER_PALETTE = { awaiting: '#0ea5e9', unread: '#16a34a', running: '#f97316', today: '#a855f7' }

/** Inline custom properties equivalent to what `customPaletteVars()` puts on the real bar. */
function customStyleAttr(custom) {
  if (!custom) return ''
  const vars = {
    '--wbp-a': custom.awaiting,
    '--wbp-a-soft': `color-mix(in srgb, ${custom.awaiting} 12%, transparent)`,
    '--wbp-u': custom.unread,
    '--wbp-u-soft': `color-mix(in srgb, ${custom.unread} 12%, transparent)`,
    '--wbp-r': custom.running,
    '--wbp-r-soft': `color-mix(in srgb, ${custom.running} 12%, transparent)`,
    '--wbp-t': custom.today,
    '--wbp-t-soft': `color-mix(in srgb, ${custom.today} 12%, transparent)`,
  }
  return ` style="${Object.entries(vars).map(([key, value]) => `${key}: ${value}`).join('; ')}"`
}

function barHtml(style, palette = 'native', custom = null) {
  const chips = ['awaiting', 'failed', 'unread', 'running', 'today'].map((key) => chipHtml(key, style)).join('')
  const customAttr = palette === 'custom' ? customStyleAttr(custom) : ''
  return `<div class="wbp-bar" data-tone="awaiting" data-pulse="false" data-preview="false" data-style="${style}" data-palette="${palette}" data-radius="pill" data-solid="true"${customAttr}>`
    + '<span class="wbp-srOnly" role="status" aria-live="polite" aria-atomic="true">会话状态：待确认 2，失败 1，未读 2，运行中 1，今日 5</span>'
    + `<div class="wbp-chips" role="group" aria-label="会话状态条">${chips}</div></div>`
}

function railHtml(palette = 'native', tone = 'awaiting', custom = null) {
  const customAttr = palette === 'custom' ? customStyleAttr(custom) : ''
  return `<div class="wbp-rail" data-tone="${tone}" data-pulse="false" data-style="filled" data-palette="${palette}" data-solid="true"${customAttr}>`
    + '<span class="wbp-srOnly" role="status" aria-live="polite" aria-atomic="true">会话状态：待确认 2，失败 1，未读 2，运行中 1，今日 5</span>'
    + '<button type="button" class="wbp-railButton" aria-label="会话状态条" aria-expanded="false"><span class="wbp-railBadge">4</span></button></div>'
}

const REMOTE_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>'
const ARENA_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/></svg>'

function remoteHtml() {
  return '<div class="dshRemoteSidebarEntry isWide"><button type="button" class="dshRemoteModeButton" aria-pressed="false">'
    + `<span class="dshRemoteComputerIcon">${REMOTE_ICON}</span><span class="dshRemoteSidebarLabel">Remote</span>`
    + '</button></div>'
}

function arenaHtml() {
  return '<div class="arena-dock-entry arena-dock-wide"><button type="button" class="arena-dock-button" aria-pressed="false">'
    + `<span class="arena-dock-glyph">${ARENA_ICON}</span><span class="arena-dock-label">智能体竞技场</span>`
    + '</button></div>'
}

/** One real list-outlet structure: outlet + display:contents item anchors + plugin roots. */
function footerCaseHtml({ id, collapsed = false, bar = '', costMeter = false }) {
  const card = costMeter
    ? '<div data-plugin="dsh-cost-meter" data-slot-item style="display: contents">'
      + '<div class="cm-sidebar-card" data-cm-sidebar-card>费用总览 · 示例卡片</div></div>'
    : ''
  const entries = collapsed
    ? `<div data-plugin="dsh-workbench-plus" data-slot-item style="display: contents">${railHtml()}</div>`
    : `${costMeter ? card : ''}`
      + `<div data-plugin="ds-harness-remote" data-slot-item style="display: contents">${remoteHtml()}</div>`
      + `<div data-plugin="dsh-agent-arena" data-slot-item style="display: contents">${arenaHtml()}</div>`
      + `<div data-plugin="dsh-workbench-plus" data-slot-item style="display: contents">${bar}</div>`
  return `<div class="case" id="${id}">
  <div class="sidebar${collapsed ? ' collapsed' : ''}">
    <div class="spacer"></div>
    <div class="footArea">
      <div class="footerActions">
        <div data-plugin="ds-harness-remote" data-slot="sidebar.footer.action" style="display: contents">${entries}</div>
      </div>
      <div class="settingsArea"><span class="more">… 更多</span><span class="settings-glyph">◎</span></div>
    </div>
  </div>
</div>`
}

function popoverHtml(palette, style = 'filled', custom = null) {
  const rows = [
    { dot: 'warning', title: '示例：等你确认这一个', group: 'TEST', time: '2 分钟' },
    { dot: 'ongoing', title: '示例：正在执行', group: 'TEST', time: '1 分钟' },
    { dot: 'done', title: '示例：跑完了但还没看', group: 'TEST', time: '35 分钟' },
    { dot: 'error', title: '示例：运行失败', group: 'TEST', time: '1 小时' },
    { dot: 'idle', title: '示例：空闲会话', group: 'ds-workbench-plus', time: '3 小时' },
  ]
  const body = rows.map((row) => {
    const glyph = style === 'glyph' && row.dot === 'ongoing' ? spinnerSpans() : ''
    return `<button type="button" class="wbp-popRow" data-dot="${row.dot}">`
      + `<span class="wbp-dot" data-dot="${row.dot}" aria-hidden="true">${glyph}</span>`
      + `<span class="wbp-popRowBody"><span class="wbp-popRowTitle">${row.title}</span><span class="wbp-popRowGroup">${row.group}</span></span>`
      + `<span class="wbp-popRowTime">${row.time}</span></button>`
  }).join('')
  const customAttr = palette === 'custom' ? customStyleAttr(custom) : ''
  return `<div class="pop-case" id="pop-${palette}-${style}">`
    + `<div class="wbp-pop" data-style="${style}" data-palette="${palette}" role="dialog" aria-label="会话状态条"${customAttr}>`
    + '<div class="wbp-popHead"><span class="wbp-popTitle">待确认</span><span class="wbp-popCount">4</span></div>'
    + `<div class="wbp-popBody">${body}</div></div></div>`
}

/** The CSS-only shape of the right-sidebar top-strip Dock side radiogroup. */
function dockSideSampleHtml() {
  const rightGlyph = '<svg viewBox="0 0 20 18" width="16" height="16" fill="none" aria-hidden="true">'
    + '<rect x="1.8" y="1.8" width="16.4" height="14.4" rx="2.4" fill="none" stroke="currentColor" stroke-width="1.35"/>'
    + '<path d="M11.9 1.8H15.8A2.4 2.4 0 0 1 18.2 4.2V13.8A2.4 2.4 0 0 1 15.8 16.2H11.9Z" fill="currentColor" fill-opacity=".28"/>'
    + '<path d="M11.9 1.8V16.2" fill="none" stroke="currentColor" stroke-width="1.25"/></svg>'
  const bottomGlyph = '<svg viewBox="0 0 20 18" width="16" height="16" fill="none" aria-hidden="true">'
    + '<rect x="1.8" y="1.8" width="16.4" height="14.4" rx="2.4" fill="none" stroke="currentColor" stroke-width="1.35"/>'
    + '<path d="M1.8 11.5H18.2V13.8A2.4 2.4 0 0 1 15.8 16.2H4.2A2.4 2.4 0 0 1 1.8 13.8Z" fill="currentColor" fill-opacity=".28"/>'
    + '<path d="M1.8 11.5H18.2" fill="none" stroke="currentColor" stroke-width="1.25"/></svg>'
  return '<span class="fake-tab active">文件</span><span class="fake-tab">任务</span>'
    + '<span class="fake-fill"></span>'
    + '<span class="wbp-dock-side" id="dock-side-sample" role="radiogroup" aria-label="停靠位置">'
    + `<button type="button" class="wbp-dock-sideBtn" id="dock-side-right" role="radio" aria-checked="true" aria-label="停靠于右侧" data-wbp-dock-side-pos="right" data-wbp-dock-tip="停靠于右侧" tabindex="0">${rightGlyph}</button>`
    + `<button type="button" class="wbp-dock-sideBtn" id="dock-side-bottom" role="radio" aria-checked="false" aria-label="停靠于底部" data-wbp-dock-side-pos="bottom" data-wbp-dock-tip="停靠于底部" tabindex="-1">${bottomGlyph}</button>`
    + '</span>'
    + '<span class="fake-split" aria-hidden="true"></span>'
    + '<span class="fake-chrome" aria-hidden="true"><i></i><i></i><i></i></span>'
}

function hostFeedbackHtml() {
  const row = (phase, message, retry) => '<div class="host-feedback-case">'
    + '<div class="wbp-settingRow">'
    + '<div class="wbp-settingCopy">'
    + '<span class="wbp-settingLabel">启用终端自动识别</span>'
    + '<span class="wbp-settingHint">关闭后本插件不再向「新建终端」补充 Shell。</span>'
    + `<div class="wbp-hostSync" data-phase="${phase}" role="${phase === 'failed' ? 'alert' : 'status'}">`
    + `<span class="wbp-hostSyncText">${message}</span>`
    + (retry ? '<button type="button" class="wbp-hostRetry">重试</button>' : '')
    + '</div></div>'
    + '<button type="button" role="switch" class="wbp-switch" data-on="true" aria-checked="true" '
    + `data-disabled="${phase === 'failed' ? 'false' : 'true'}" aria-busy="${phase === 'pending' ? 'true' : 'false'}"`
    + `${phase === 'failed' || phase === 'ready' ? '' : ' disabled'}>`
    + '<span class="wbp-switchTrack" data-on="true" aria-hidden="true"><span class="wbp-switchThumb"></span></span>'
    + '</button></div></div>'
  return `<div id="host-feedback-refused">${row('failed', 'Host 未接受这次修改，开关保持原值。', true)}</div>`
    + `<div id="host-feedback-pending">${row('pending', '正在保存到 Host…', false)}</div>`
}

function buildHarnessHtml(barCss) {
  // Harness-only shell: sidebar frame, stage layout and representative colors
  // that do not come from the stylesheet under test. Kept clearly separate from
  // the first-party / peer fixtures.
  const harnessCss = `
*, *::before, *::after { box-sizing: border-box; }
html, body { margin: 0; padding: 0; }
body {
  padding: 18px;
  background: #eef0f3;
  color: var(--dsw-alias-label-primary);
  font-family: "Segoe UI", "Microsoft YaHei", "Noto Sans CJK SC", "PingFang SC", "DejaVu Sans", sans-serif;
}
h2 { font: 600 12px/1.4 Consolas, ui-monospace, monospace; color: #444; margin: 26px 0 10px; }
.layout-grid { display: flex; flex-wrap: wrap; gap: 22px; align-items: flex-start; }
.case { width: 278px; }
.sidebar {
  width: 254px; height: 300px; display: flex; flex-direction: column; justify-content: flex-end;
  overflow: hidden; padding: 4px 0 2px;
  background: var(--dsw-alias-bg-base); border: 1px solid #dfe3e8; border-radius: 10px;
}
.sidebar.collapsed { width: 56px; }
.spacer { flex: 1 1 auto; }
.settingsArea { display: flex; align-items: center; justify-content: space-between; height: 34px; padding: 4px 12px 2px; color: var(--dsw-alias-label-primary); }
.sidebar.collapsed .settingsArea { justify-content: center; padding: 4px 0 2px; }
.settingsArea .more { font-size: 14px; }
.cm-sidebar-card {
  width: 100%; padding: 10px 12px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px;
  background: var(--dsw-alias-bg-layer-2); font-size: 12px; line-height: 1.5; color: var(--dsw-alias-label-secondary);
}
.dshRemoteComputerIcon svg { display: block; }
.palette-grid { display: flex; flex-wrap: wrap; gap: 16px; }
.bar-sample { width: 252px; background: var(--dsw-alias-bg-base); }
.rail-sample { width: 56px; background: var(--dsw-alias-bg-base); }
.pop-grid { display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-start; }
.pop-case { width: 372px; }
.pop-grid .wbp-pop { position: relative !important; left: auto !important; bottom: auto !important; max-height: none; width: 360px !important; }
.dock-side-strip { display: flex; align-items: center; gap: 4px; width: 520px; height: 38px; padding: 10px 6px 0 10px; border: 1px solid #dfe3e8; border-radius: 8px; background: var(--dsw-alias-bg-base); }
.fake-tab { display: inline-flex; align-items: center; height: 28px; padding: 0 10px; border-radius: 6px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.fake-tab.active { background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-primary); }
.fake-fill { flex: 1 1 0; min-width: 0; }
.fake-split { flex: none; width: 28px; height: 28px; border-radius: 6px; background: var(--dsw-alias-bg-layer-2); }
.fake-chrome { display: flex; flex: none; gap: 4px; }
.fake-chrome i { display: block; width: 28px; height: 28px; border-radius: 6px; background: var(--dsw-alias-bg-layer-2); }
.host-feedback-case { width: 330px; padding: 10px 12px; background: var(--dsw-alias-bg-base); border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px; }
`
  const custom = CUSTOM_BROWSER_PALETTE
  const bars = ['native', 'default', 'cool', 'soft', 'strong', 'custom']
    .map((palette) => `<div class="bar-sample" id="palette-bar-${palette}">${barHtml('filled', palette, palette === 'custom' ? custom : null)}</div>`).join('\n')
  const pops = ['native', 'default', 'cool', 'soft', 'strong', 'custom']
    .map((palette) => popoverHtml(palette, 'filled', palette === 'custom' ? custom : null)).join('\n')
  const meta = (title) => `<h2>${title}</h2>`

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>dsh-workbench-plus · status bar layout regression</title>
<style>${read('theme-tokens.css')}</style>
<style>${harnessCss}</style>
<style>${read('dsh-footer.css')}</style>
<style>${read('footer-peers.css')}</style>
<style>${read('cost-meter-wrap.css')}</style>
<style>${read('corner-shape.css')}</style>
<style id="wbp-bar-css">${barCss}</style>
</head>
<body>
${meta('footer · wide · no cost-meter · filled')}
<div class="layout-grid">${footerCaseHtml({ id: 'footer-no-cost', bar: barHtml('filled') })}</div>
${meta('footer · wide · no cost-meter · glyph')}
<div class="layout-grid">${footerCaseHtml({ id: 'footer-no-cost-glyph', bar: barHtml('glyph') })}</div>
${meta('status bar · dots (round-icon regression)')}
<div class="bar-sample" id="status-dots">${barHtml('dots')}</div>
${meta('footer · wide · cost-meter card active · filled')}
<div class="layout-grid">${footerCaseHtml({ id: 'footer-cost-meter', bar: barHtml('filled'), costMeter: true })}</div>
${meta('footer · collapsed rail · guarded wrap rule must stay off')}
<div class="layout-grid">${footerCaseHtml({ id: 'footer-collapsed', collapsed: true })}</div>
${meta('palette propagation into chips')}
<div class="palette-grid">${bars}</div>
${meta('popover row markers — filled (real palette variables)')}
<div class="pop-grid">${pops}</div>
${meta('popover row markers — glyph style')}
<div class="pop-grid">${popoverHtml('native', 'glyph')}</div>
${meta('rail tone colors follow the palette')}
<div class="palette-grid">
  <div class="rail-sample" id="rail-cool-running">${railHtml('cool', 'running')}</div>
  <div class="rail-sample" id="rail-cool-awaiting">${railHtml('cool', 'awaiting')}</div>
  <div class="rail-sample" id="rail-custom-running">${railHtml('custom', 'running', custom)}</div>
  <div class="rail-sample" id="rail-custom-awaiting">${railHtml('custom', 'awaiting', custom)}</div>
</div>
${meta('Dock side — right-sidebar top-strip radiogroup')}
<div class="dock-side-strip" id="dock-side-strip">${dockSideSampleHtml()}</div>
${meta('Host-sync feedback — failed alert with retry, and pending status')}
<div class="layout-grid">${hostFeedbackHtml()}</div>
<script src="./layout-checks.js"></script>
<script>window.__layoutReport = window.__runLayoutChecks();</script>
</body>
</html>`
}

/** Find a Chromium-family browser on this machine. */
function findBrowser() {
  const explicit = process.env.WBP_CHROME_PATH || process.env.CHROME_PATH
  const candidates = explicit ? [explicit] : []
  if (process.platform === 'win32') {
    for (const base of [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]) {
      if (!base) continue
      candidates.push(
        path.join(base, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        path.join(base, 'Microsoft', 'Edge', 'Application', 'msedge.exe'),
        path.join(base, 'Chromium', 'Application', 'chrome.exe'),
      )
    }
  } else if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    )
  } else {
    candidates.push(
      '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
      '/usr/bin/microsoft-edge', '/usr/bin/microsoft-edge-stable', '/snap/bin/chromium',
      '/opt/google/chrome/chrome', '/opt/google/chrome/google-chrome', '/opt/microsoft/msedge/msedge',
    )
  }
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) return candidate
  }
  throw new Error(`No Chrome / Chromium / Edge found. Set WBP_CHROME_PATH to the browser executable. Tried:\n  ${candidates.filter(Boolean).join('\n  ')}`)
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** Launch headless Chrome with a private profile and expose its page target. */
async function launchBrowser(executable, profileDir, pageUrl) {
  const args = [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--hide-scrollbars', '--force-device-scale-factor=1',
    '--remote-debugging-port=0', `--user-data-dir=${profileDir}`,
    '--window-size=1280,1800', pageUrl,
  ]
  if (process.platform === 'linux') args.unshift('--no-sandbox', '--disable-dev-shm-usage')
  const child = spawn(executable, args, { stdio: 'ignore' })
  let spawnError = null
  child.on('error', (error) => { spawnError = error })
  const portFile = path.join(profileDir, 'DevToolsActivePort')
  let portText = ''
  // On Windows the process returned by `spawn` can be a launcher that exits as
  // soon as the real headless browser starts, so an early `exit` is not
  // failure: the DevToolsActivePort file is the authoritative readiness signal.
  for (let attempt = 0; attempt < 300; attempt += 1) {
    if (spawnError) throw new Error(`could not start browser: ${spawnError.message}`)
    if (fs.existsSync(portFile)) {
      try { portText = fs.readFileSync(portFile, 'utf8').trim() } catch { portText = '' }
      if (portText) break
    }
    await sleep(50)
  }
  if (!portText) throw new Error('browser did not expose DevToolsActivePort')
  const port = Number(portText.split(/\r?\n/)[0])
  let targets = []
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/list`)
      targets = await response.json()
      if (targets.some((target) => target.type === 'page')) break
    } catch { /* the HTTP endpoint may need a moment after the port file appears */ }
    await sleep(100)
  }
  const page = targets.find((target) => target.type === 'page')
  if (!page) throw new Error('browser started but exposed no page target')
  return { child, page, port }
}

/** Stop a Chromium process tree if graceful DevTools shutdown did not work. */
function killBrowserByProfile(profileDir) {
  try {
    if (process.platform === 'win32') {
      const escaped = profileDir.replaceAll("'", "''")
      spawnSync('powershell.exe', [
        '-NoProfile', '-Command',
        `Get-CimInstance Win32_Process | Where-Object { $_.Name -match '^(chrome|msedge|chromium)\\.exe$' -and $_.CommandLine -and $_.CommandLine.Contains('${escaped}') } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`,
      ], { stdio: 'ignore', timeout: 15_000 })
    } else {
      spawnSync('pkill', ['-f', profileDir], { stdio: 'ignore', timeout: 5_000 })
    }
  } catch { /* best effort cleanup */ }
}

/** Ask the browser to shut itself down through the browser-level CDP socket. */
async function closeBrowserGracefully(port) {
  try {
    const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()
    if (!version.webSocketDebuggerUrl) return false
    const socket = new WebSocket(version.webSocketDebuggerUrl)
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true })
      socket.addEventListener('error', () => reject(new Error('browser DevTools socket failed')), { once: true })
    })
    socket.send(JSON.stringify({ id: 1, method: 'Browser.close' }))
    for (let attempt = 0; attempt < 40; attempt += 1) {
      await sleep(150)
      try {
        await fetch(`http://127.0.0.1:${port}/json/version`)
      } catch {
        return true
      }
    }
    try { socket.close() } catch { /* ignore */ }
    return false
  } catch {
    return false
  }
}

async function removeProfileDirectory(profileDir) {
  for (let attempt = 0; attempt < 25; attempt += 1) {
    try {
      fs.rmSync(profileDir, { recursive: true, force: true })
      return
    } catch {
      await sleep(200)
    }
  }
  console.warn(`could not remove temporary profile: ${profileDir}`)
}

/** Minimal CDP client over the built-in WebSocket (Node >= 22). */
async function openCdp(webSocketDebuggerUrl) {
  const socket = new WebSocket(webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true })
    socket.addEventListener('error', () => reject(new Error('DevTools WebSocket failed to open')), { once: true })
  })
  let nextId = 0
  const pending = new Map()
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data)
    if (message.id === undefined || !pending.has(message.id)) return
    const { resolve, reject } = pending.get(message.id)
    pending.delete(message.id)
    if (message.error) reject(new Error(`${message.error.message} (${message.error.code})`))
    else resolve(message.result)
  })
  return {
    send(method, params = {}) {
      const id = ++nextId
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject })
        socket.send(JSON.stringify({ id, method, params }))
      })
    },
    close() {
      try { socket.close() } catch { /* already closed */ }
    },
  }
}

async function main() {
  const executable = findBrowser()
  const barCss = await loadBarCss()
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'wbp-ui-layout-'))
  const htmlPath = path.join(profileDir, 'harness.html')
  fs.writeFileSync(htmlPath, buildHarnessHtml(barCss))
  fs.copyFileSync(path.join(UI_FIXTURES, 'layout-checks.js'), path.join(profileDir, 'layout-checks.js'))
  const pageUrl = pathToFileURL(htmlPath).href
  if (VERBOSE) console.log(`browser: ${executable}\nharness: ${htmlPath}`)

  let browser = null
  let launchAttempted = false
  let cdp
  let failed = false
  try {
    launchAttempted = true
    browser = await launchBrowser(executable, profileDir, pageUrl)
    cdp = await openCdp(browser.page.webSocketDebuggerUrl)
    await cdp.send('Runtime.enable')
    // Wait until the inline report exists (the page is local and synchronous;
    // this only tolerates the gap between navigation commit and script eval).
    let report
    for (let attempt = 0; attempt < 100; attempt += 1) {
      try {
        const evaluated = await cdp.send('Runtime.evaluate', {
          expression: 'window.__layoutReport ? JSON.stringify(window.__layoutReport) : null',
          returnByValue: true,
        })
        if (evaluated.exceptionDetails) {
          throw new Error(`page error: ${evaluated.exceptionDetails.exception?.description || evaluated.exceptionDetails.text}`)
        }
        if (typeof evaluated.result?.value === 'string') {
          report = JSON.parse(evaluated.result.value)
          break
        }
      } catch (error) {
        if (error.message?.startsWith('page error:')) throw error
      }
      await sleep(100)
    }
    if (!report) throw new Error('layout checks did not produce a report')
    if (SCREENSHOT) {
      const shot = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true })
      fs.writeFileSync(SCREENSHOT, Buffer.from(shot.data, 'base64'))
      console.log(`screenshot: ${SCREENSHOT}`)
    }
    if (VERBOSE) console.log(JSON.stringify(report.metrics, null, 2))

    const checks = report.checks ?? []
    let passed = 0
    for (const check of checks) {
      if (check.ok) {
        passed += 1
        if (VERBOSE) console.log(`  ok   ${check.name}`)
      } else {
        failed = true
        console.error(`  FAIL ${check.name}`)
        if (check.detail) console.error(`       ${check.detail}`)
      }
    }
    const names = new Set(checks.map((check) => check.name))
    console.log(`UI layout checks: ${passed} passed, ${checks.length - passed} failed (${names.size} unique)`)
    if (checks.length === 0) throw new Error('no checks ran')
  } finally {
    try { if (cdp) cdp.close() } catch { /* ignore */ }
    if (browser !== null) {
      const closed = await closeBrowserGracefully(browser.port)
      if (!closed) {
        try { browser.child?.kill() } catch { /* ignore */ }
        killBrowserByProfile(profileDir)
        await sleep(300)
      }
    } else if (launchAttempted) {
      killBrowserByProfile(profileDir)
    }
    if (!KEEP) {
      await removeProfileDirectory(profileDir)
    } else {
      console.log(`kept harness: ${htmlPath}`)
    }
  }
  if (failed) process.exitCode = 1
}

main().catch((error) => {
  console.error(`ui-layout-check: ${error.stack || error.message || error}`)
  process.exitCode = 1
})
