import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, it } from 'node:test'

/** Captured ModuleLoader definition from the client bundle. */
let definition

globalThis.window = {
  __ModuleLoader__: {
    load(value) {
      definition = value
    },
  },
}

await import('../lib/client.js')

const PRIMITIVES = '@deepseek-ai/dsh-client-ui-primitives'
const react = {
  Fragment: Symbol.for('test.fragment'),
  createElement(type, props, ...children) {
    const merged = { ...(props ?? {}) }
    if (children.length === 1) merged.children = children[0]
    else if (children.length > 1) merged.children = children
    return { type, props: merged, children }
  },
}
const primitives = {
  MenuItemButton: function MenuItemButton() {},
}
const client = definition.factory((name) => {
  if (name === 'react') return react
  if (name === PRIMITIVES) return primitives
  throw new Error(`unexpected module: ${name}`)
})
const internals = client.__internals

/** Effect labels the plugin always registers, whatever the host provides. */
const BASE_EFFECT_LABELS = [
  'workbench-plus: copy',
  'workbench-plus: status bar',
  'workbench-plus: settings section',
  'workbench-plus: settings icon',
]

/**
 * Effect labels registered when a document exists.
 *
 * The stylesheet sits here rather than inside the dock controller: the bar
 * needs its rules even when docking never starts.
 */
const DOCUMENT_EFFECT_LABELS = [
  ...BASE_EFFECT_LABELS.slice(0, 4),
  'workbench-plus: styles',
]

describe('pure layout helpers', () => {
  it('parses the left sidebar track from the frame inline columns', () => {
    assert.equal(internals.parseSidebarTrack('280px minmax(400px, 1fr) minmax(0px, 630px)'), 280)
    assert.equal(internals.parseSidebarTrack('56px minmax(0px, 1fr) 0px'), 56)
    assert.equal(internals.parseSidebarTrack('0px minmax(400px, 1fr) 0px'), 0)
    assert.equal(internals.parseSidebarTrack('minmax(400px, 1fr) 0px 0px'), null)
    assert.equal(internals.parseSidebarTrack(''), null)
    assert.equal(internals.parseSidebarTrack(undefined), null)
  })

  it('clamps the bottom panel height', () => {
    assert.equal(internals.clampDockHeight(300, 900), 300)
    assert.equal(internals.clampDockHeight(10, 900), 160)
    assert.equal(internals.clampDockHeight(2_000, 900), 675)
    assert.equal(internals.clampDockHeight(Number.NaN, 800), 336)
    // ARIA and clamping read the same inclusive bounds, so a screen reader can
    // never announce a maximum the keyboard / dock could not actually reach.
    assert.deepEqual(internals.dockHeightBounds(900), { min: 160, max: 675 })
    assert.deepEqual(internals.dockHeightBounds(300), { min: 160, max: 180 })
    assert.deepEqual(internals.dockHeightBounds(100), { min: 160, max: 160 })
    assert.deepEqual(internals.dockHeightBounds(Number.NaN), { min: 160, max: 600 })
  })

  it('normalizes stored preferences and tolerates bad values', () => {
    const bar = { enabled: true, awaiting: true, failed: true, unread: true, running: true, today: false, pulse: true, style: 'filled', palette: 'native', custom: { awaiting: '#f59e0b', unread: '#7c3aed', running: '#4176e6', today: '#61666b' }, radius: 'pill', solid: true }
    const om = internals.defaultOpenMode()
    assert.deepEqual(internals.normalizePrefs({ position: 'bottom', height: '420' }), {
      position: 'bottom',
      height: 420,
      statusBar: bar,
      openMode: om,
      dockEnabled: true,
      shellEnabled: true,
    })
    assert.deepEqual(internals.normalizePrefs({ position: 'other', height: -1 }), {
      position: 'right',
      height: null,
      statusBar: bar,
      openMode: om,
      dockEnabled: true,
      shellEnabled: true,
    })
    assert.deepEqual(internals.normalizePrefs(null), { position: 'right', height: null, statusBar: bar, openMode: om, dockEnabled: true, shellEnabled: true })
  })


  it('round-trips the open-mode preference through storage', () => {
    // Every durable field has to be named twice: once in normalizePrefs, once
    // in writePrefs. openMode was added to the reader and the UI but not to
    // the writer, so a choice survived in memory, looked applied, and was
    // gone after the next reload — the dropdown read back as the default and
    // every click went wherever the extension tables said.
    const map = new Map()
    const storage = {
      getItem(key) { return map.has(key) ? map.get(key) : null },
      setItem(key, value) { map.set(key, value) },
    }
    const prefs = internals.normalizePrefs(null)
    prefs.openMode.fallback = 'system'
    prefs.openMode.types.markdown = 'system'
    prefs.openMode.types.html = 'sidebar'
    internals.writePrefs(storage, prefs)

    const stored = JSON.parse(map.get(internals.STORAGE_KEY))
    assert.ok(stored.openMode !== undefined, 'writePrefs must persist openMode')

    const back = internals.readPrefs(storage)
    assert.equal(back.openMode.fallback, 'system')
    assert.equal(back.openMode.types.markdown, 'system')
    assert.equal(back.openMode.types.html, 'sidebar')
    // And the value that comes back is the one routing uses.
    assert.equal(internals.decideOpenMode('C:/a/x.md', back.openMode, true), 'system')
    assert.equal(internals.decideOpenMode('C:/a/x.html', back.openMode, true), 'preview')
  })

  it('names every durable field in both the reader and the writer', () => {
    // The structural guard for the same class of mistake: a field that the
    // reader understands but the writer drops is invisible until a reload.
    const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
    const writeStart = source.indexOf('function writePrefs(storage, prefs)')
    assert.ok(writeStart !== -1, 'writePrefs exists')
    const writeEnd = source.indexOf('function getStorage', writeStart)
    const body = source.slice(writeStart, writeEnd === -1 ? undefined : writeEnd)
    for (const field of ['position', 'height', 'statusBar', 'openMode', 'dockEnabled', 'shellEnabled']) {
      assert.ok(body.includes(field + ':'), 'writePrefs must persist ' + field)
    }
  })

  it('round-trips the right-sidebar feature switches and defaults them on', () => {
    // The two switches on the "right sidebar" tab are durable preferences. An
    // older profile has neither field, so both must default to on; only an
    // explicit false turns one off.
    const map = new Map()
    const storage = {
      getItem(key) { return map.has(key) ? map.get(key) : null },
      setItem(key, value) { map.set(key, value) },
    }
    const defaults = internals.normalizePrefs(null)
    assert.equal(defaults.dockEnabled, true)
    assert.equal(defaults.shellEnabled, true)

    defaults.dockEnabled = false
    defaults.shellEnabled = false
    internals.writePrefs(storage, defaults)
    const stored = JSON.parse(map.get(internals.STORAGE_KEY))
    assert.equal(stored.dockEnabled, false)
    assert.equal(stored.shellEnabled, false)
    const back = internals.readPrefs(storage)
    assert.equal(back.dockEnabled, false)
    assert.equal(back.shellEnabled, false)

    // Non-boolean / missing values never switch a feature off by accident:
    // the Host readers use the same "only false is off" rule for config.
    assert.equal(internals.normalizePrefs({ dockEnabled: 0, shellEnabled: 'no' }).dockEnabled, true)
    assert.equal(internals.normalizePrefs({ dockEnabled: 0, shellEnabled: 'no' }).shellEnabled, true)
    assert.equal(internals.readPrefs(null).dockEnabled, true)
    assert.equal(internals.readPrefs(null).shellEnabled, true)

    // Switching one feature does not disturb the other durable fields.
    const partial = internals.normalizePrefs({ position: 'bottom', height: 420, dockEnabled: false })
    assert.equal(partial.position, 'bottom')
    assert.equal(partial.height, 420)
    assert.equal(partial.shellEnabled, true)
  })

  it('reads and writes preferences without throwing on storage failure', () => {
    const bar = { enabled: true, awaiting: true, failed: true, unread: true, running: true, today: false, pulse: true, style: 'filled', palette: 'native', custom: { awaiting: '#f59e0b', unread: '#7c3aed', running: '#4176e6', today: '#61666b' }, radius: 'pill', solid: true }
    const om = internals.defaultOpenMode()
    const map = new Map()
    const storage = {
      getItem(key) {
        return map.has(key) ? map.get(key) : null
      },
      setItem(key, value) {
        map.set(key, value)
      },
    }
    assert.deepEqual(internals.readPrefs(storage), { position: 'right', height: null, statusBar: bar, openMode: om, dockEnabled: true, shellEnabled: true })
    internals.writePrefs(storage, { position: 'bottom', height: 400 })
    assert.deepEqual(internals.readPrefs(storage), { position: 'bottom', height: 400, statusBar: bar, openMode: om, dockEnabled: true, shellEnabled: true })

    const throwing = {
      getItem() {
        throw new Error('no storage')
      },
      setItem() {
        throw new Error('no storage')
      },
    }
    assert.deepEqual(internals.readPrefs(throwing), { position: 'right', height: null, statusBar: bar, openMode: om, dockEnabled: true, shellEnabled: true })
    assert.doesNotThrow(() => internals.writePrefs(throwing, { position: 'bottom', height: 400 }))
    assert.deepEqual(internals.readPrefs(null), { position: 'right', height: null, statusBar: bar, openMode: om, dockEnabled: true, shellEnabled: true })
  })

  it('persists the custom palette and its four colours through the settings handler', () => {
    const env = createDockEnvironment({ prefs: { position: 'right', height: null } })
    withFakeGlobals(env.globals, () => {
      const ctx = createClientCtx()
      client.apply(ctx)
      const registration = ctx.slots.state.registrations.find((entry) => entry.definition.name === 'settings.section')
      const settings = registration.definition.inject()
      const custom = { awaiting: '#0ea5e9', unread: '#16a34a', running: '#f97316', today: '#a855f7' }

      settings.onToggle('palette', 'custom')
      settings.onToggle('custom', custom)

      assert.equal(settings.getSettings().palette, 'custom')
      assert.deepEqual(settings.getSettings().custom, custom)
      const stored = JSON.parse(env.storage.getItem('dsh.workbench-plus.v1')).statusBar
      assert.equal(stored.palette, 'custom')
      assert.deepEqual(stored.custom, custom)
      runCleanups(ctx.effects)
    })
  })
})

describe('local-file link opening', () => {
  it('decodes the file: URL shapes a Markdown destination can produce', () => {
    assert.equal(
      internals.decodeLocalFilePath('file:///D:/%E5%88%86%E6%9E%90%E6%95%B0%E6%8D%AE/%E6%8A%A5%E5%91%8A.html'),
      'D:\\分析数据\\报告.html',
    )
    assert.equal(internals.decodeLocalFilePath('file:///D:/a/b%20c.html'), 'D:\\a\\b c.html')
    assert.equal(internals.decodeLocalFilePath('file:///D:/a/b.html'), 'D:\\a\\b.html')
    // A fragment or query addresses a position inside the file, not another file.
    assert.equal(internals.decodeLocalFilePath('file:///D:/a/b.html#L20'), 'D:\\a\\b.html')
    // UNC host keeps the share.
    assert.equal(internals.decodeLocalFilePath('file://server/share/a.html'), '\\\\server\\share\\a.html')
    // localhost: only if it is the whole host.
    assert.equal(internals.decodeLocalFilePath('file://localhost/D:/a/b.html'), 'D:\\a\\b.html')
    // A bare Windows path is accepted, and its separators are normalised: the
    // Host half hands this to Windows programs, while a model writing a link
    // naturally types forward slashes.
    assert.equal(internals.decodeLocalFilePath('D:\\a\\b.html'), 'D:\\a\\b.html')
    assert.equal(internals.decodeLocalFilePath('D:/a/b.html'), 'D:\\a\\b.html')
  })

  it('spells the same file identically however the link was written', () => {
    // Both spellings reach the same Host call, so both must decode to the same
    // string. They did not: the `file://` branch flattened separators and the
    // bare-path branch did not, so one file arrived as `D:\a\b.md` and the
    // other as `D:/a/b.md` depending on how a model happened to write it.
    const bare = internals.decodeLocalFilePath('C:/demo-files/notes.md')
    const url = internals.decodeLocalFilePath('file:///C:/demo-files/notes.md')
    assert.equal(bare, url, 'bare and file:// spellings must agree')
    assert.equal(bare, 'C:\\demo-files\\notes.md')

    // Percent escapes are decoded in the bare form too, not just the URL form.
    assert.equal(internals.decodeLocalFilePath('C:/a/b%20c.md'), 'C:\\a\\b c.md')
    // A drive letter alone is not a path the Host can open.
    assert.equal(internals.decodeLocalFilePath('C:/'), 'C:\\')
  })

  it('refuses non-file destinations so the stock handling stays in charge', () => {
    assert.equal(internals.decodeLocalFilePath('https://example.com/a.html'), null)
    assert.equal(internals.decodeLocalFilePath('http://localhost:10584/'), null)
    assert.equal(internals.decodeLocalFilePath('mailto:someone@example.com'), null)
    assert.equal(internals.decodeLocalFilePath('dsh-resource://file/session/s/x.md'), null)
    assert.equal(internals.decodeLocalFilePath('#anchor'), null)
    assert.equal(internals.decodeLocalFilePath(''), null)
    assert.equal(internals.decodeLocalFilePath(null), null)
    assert.equal(internals.decodeLocalFilePath(undefined), null)
    // `file://` with an empty path names no file.
    assert.equal(internals.decodeLocalFilePath('file://'), null)
  })

  it('knows which schemes DSH already opens', () => {
    for (const protocol of ['http:', 'https:', 'mailto:', 'tel:', 'dsh-resource:', 'dsh-app:']) {
      assert.equal(internals.isNativelyHandledScheme(protocol), true, protocol)
    }
    for (const protocol of ['file:', 'vscode:', 'obsidian:']) {
      assert.equal(internals.isNativelyHandledScheme(protocol), false, protocol)
    }
  })

  /** Build a document double that records capture-phase click / pointer listeners. */
  function createClickDocument(options = {}) {
    const listeners = []
    return {
      listeners,
      baseURI: 'https://127.0.0.1:10584/',
      getSelection() {
        return typeof options.selection === 'function' ? options.selection() : (options.selection ?? null)
      },
      addEventListener(type, listener, capture) {
        listeners.push({ type, listener, capture })
      },
      removeEventListener(type, listener) {
        const index = listeners.findIndex((entry) => entry.listener === listener)
        if (index !== -1) listeners.splice(index, 1)
      },
      /** Dispatch a click through the registered capture listener. */
      click(target, extra = {}) {
        const event = {
          target,
          button: 0,
          defaultPrevented: false,
          preventDefaultCalls: 0,
          stopPropagationCalls: 0,
          preventDefault() {
            this.defaultPrevented = true
            this.preventDefaultCalls += 1
          },
          stopPropagation() {
            this.stopPropagationCalls += 1
          },
          ...extra,
        }
        for (const entry of [...listeners]) if (entry.type === 'click') entry.listener(event)
        return event
      },
      /** Dispatch a capture-phase pointerdown, as a mouse press would. */
      pointerDown(extra = {}) {
        const event = { button: 0, clientX: 0, clientY: 0, ...extra }
        for (const entry of [...listeners]) if (entry.type === 'pointerdown') entry.listener(event)
        return event
      },
    }
  }

  /** Build an element double whose closest() finds the given anchor. */
  function createAnchorTarget(href) {
    const anchor = {
      href,
      getAttribute(name) {
        return name === 'href' ? href : null
      },
    }
    const target = {
      anchor,
      getAttribute(name) {
        return name === 'href' ? href : null
      },
      closest(selector) {
        return selector === 'a[href]' ? anchor : null
      },
    }
    return target
  }

  /**
   * Build a click target that both resolves the anchor and names a Session, so
   * the pre-check runs. @param href - anchor destination. @param sessionId - owning Session.
   */
  function createAnchoredTargetInSession(href, sessionId = 'session-abc') {
    const anchor = {
      href,
      getAttribute(name) {
        return name === 'href' ? href : null
      },
    }
    const sessionOwner = {
      getAttribute(name) {
        return name === 'data-conversation-session' ? sessionId : null
      },
    }
    return {
      closest(selector) {
        if (selector === 'a[href]') return anchor
        if (selector === '[data-conversation-session]') return sessionOwner
        return null
      },
    }
  }

  it('claims a plain left click on a file: link and hands the path to the Host', async () => {
    const document = createClickDocument()
    const opened = []
    const dispose = internals.installLocalLinkOpener({
      document,
      getOpenPath: () => (path) => {
        opened.push(path)
        return Promise.resolve({ ok: true })
      },
    })
    assert.equal(document.listeners.length, 2)
    assert.ok(document.listeners.every((entry) => entry.capture === true))
    assert.deepEqual(document.listeners.map((entry) => entry.type).sort(), ['click', 'pointerdown'])

    const event = document.click(createAnchorTarget('file:///D:/a/report.html'))

    assert.deepEqual(opened, ['D:\\a\\report.html'])
    assert.equal(event.preventDefaultCalls, 1)
    assert.equal(event.stopPropagationCalls, 1)

    dispose()
    assert.equal(document.listeners.length, 0)
  })

  it('leaves multi-clicks, text drags and active selections to the selection guard', () => {
    const document = createClickDocument()
    const opened = []
    const dispose = internals.installLocalLinkOpener({
      document,
      getOpenPath: () => (path) => {
        opened.push(path)
        return { ok: true }
      },
    })
    const target = createAnchorTarget('file:///D:/a/report.md')

    // A double / triple click must not open the file twice or three times.
    assert.equal(document.click(target, { detail: 2 }).preventDefaultCalls, 0)
    assert.equal(document.click(target, { detail: 3 }).preventDefaultCalls, 0)
    // A pointer that travelled more than 4px between press and click is a drag.
    document.pointerDown({ clientX: 10, clientY: 10 })
    assert.equal(document.click(target, { detail: 1, clientX: 30, clientY: 10 }).preventDefaultCalls, 0)
    // Movement within the threshold is still a click.
    document.pointerDown({ clientX: 10, clientY: 10 })
    assert.equal(document.click(target, { detail: 1, clientX: 12, clientY: 11 }).preventDefaultCalls, 1)
    // Keyboard / assistive activation reports detail 0 and always goes through.
    assert.equal(document.click(target, { detail: 0 }).preventDefaultCalls, 1)
    dispose()

    const selected = createClickDocument({ selection: { isCollapsed: false } })
    const selectedOpened = []
    const disposeSelected = internals.installLocalLinkOpener({
      document: selected,
      getOpenPath: () => (path) => {
        selectedOpened.push(path)
        return { ok: true }
      },
    })
    assert.equal(selected.click(target, { detail: 1 }).preventDefaultCalls, 0)
    disposeSelected()
    assert.deepEqual(selectedOpened, [])
    assert.deepEqual(opened, ['D:\\a\\report.md', 'D:\\a\\report.md'])
  })

  it('leaves http(s) links and modified clicks alone', () => {
    const document = createClickDocument()
    const opened = []
    internals.installLocalLinkOpener({
      document,
      getOpenPath: () => (path) => {
        opened.push(path)
        return { ok: true }
      },
    })

    const http = document.click(createAnchorTarget('https://example.com/a.html'))
    assert.equal(http.preventDefaultCalls, 0)

    const ctrl = document.click(createAnchorTarget('file:///D:/a/b.html'), { ctrlKey: true })
    assert.equal(ctrl.preventDefaultCalls, 0)

    const middle = document.click(createAnchorTarget('file:///D:/a/b.html'), { button: 1 })
    assert.equal(middle.preventDefaultCalls, 0)

    const claimed = document.click(createAnchorTarget('file:///D:/a/b.html'), { defaultPrevented: true })
    assert.equal(claimed.preventDefaultCalls, 0)

    assert.deepEqual(opened, [])
  })

  it('does not claim the click when the Host opener is unavailable', () => {
    const document = createClickDocument()
    internals.installLocalLinkOpener({ document, getOpenPath: () => null })

    const event = document.click(createAnchorTarget('file:///D:/a/b.html'))

    // Claiming a click with no opener behind it would turn "no reaction" into
    // "no reaction, and the stock behavior was suppressed too".
    assert.equal(event.preventDefaultCalls, 0)
  })

  it('reports a refused path after an async opener settles', async () => {
    const document = createClickDocument()
    const failures = []
    internals.installLocalLinkOpener({
      document,
      getOpenPath: () => () => Promise.resolve({ ok: false, error: { code: 'gateway/internal' } }),
      onFailure: (path) => failures.push(path),
    })

    document.click(createAnchorTarget('file:///D:/a/b.html'))
    await new Promise((resolve) => setImmediate(resolve))

    assert.deepEqual(failures, ['D:\\a\\b.html'])
  })

  it('pre-checks a path and reports a definite miss without opening anything', async () => {
    const document = createClickDocument()
    const opened = []
    const verified = []
    internals.installLocalLinkOpener({
      document,
      // The Session must be discoverable for the pre-check to run at all.
      getOpenPath: () => (path) => {
        opened.push(path)
        return { ok: true }
      },
      getVerifyPath: () => () => Promise.resolve({
        ok: false,
        error: { code: 'workspace-file/not-found' },
      }),
      onVerify: (path) => verified.push(path),
    })

    document.click(createAnchoredTargetInSession('file:///D:/nope/missing.txt'))
    await new Promise((resolve) => setImmediate(resolve))

    // This is the whole point: `explorer.exe` opens the Documents folder for a
    // missing path, so the pre-check has to stop the call before it is made.
    assert.deepEqual(verified, ['D:\\nope\\missing.txt'])
    assert.deepEqual(opened, [])
  })

  it('falls through to the opener when the pre-check is inconclusive', async () => {
    const document = createClickDocument()
    const opened = []
    const verified = []
    internals.installLocalLinkOpener({
      document,
      getOpenPath: () => (path) => {
        opened.push(path)
        return { ok: true }
      },
      // A locked share or a permission gate is not this plugin's verdict to make.
      getVerifyPath: () => () => Promise.resolve({ ok: false, error: { code: 'workspace-file/outside-workspace' } }),
      onVerify: (path) => verified.push(path),
    })

    document.click(createAnchoredTargetInSession('file:///D:/share/x'))
    await new Promise((resolve) => setImmediate(resolve))

    assert.deepEqual(verified, [])
    assert.deepEqual(opened, ['D:\\share\\x'])
  })

  it('opens without a pre-check when the link names no Session', async () => {
    const document = createClickDocument()
    const opened = []
    let verifierAsked = 0
    internals.installLocalLinkOpener({
      document,
      getOpenPath: () => (path) => {
        opened.push(path)
        return { ok: true }
      },
      getVerifyPath: () => {
        verifierAsked += 1
        return () => Promise.resolve({ ok: true })
      },
    })

    document.click(createAnchorTarget('file:///D:/a/b.html'))
    await new Promise((resolve) => setImmediate(resolve))

    assert.equal(verifierAsked, 0)
    assert.deepEqual(opened, ['D:\\a\\b.html'])
  })

  it('binds the desktopFiles opener through a scoped injection', async () => {
    // DSH 0.3 removed `session.openWorkspacePath`; `desktopFiles.open` is what
    // replaced it. 0.4 renames the associated service key to `remote:<name>`
    // and keeps the dotted one as a transition alias; both are registered so
    // an older Cordis that only knows the dotted key is not stranded.
    const calls = []
    const injected = []
    const slot = { current: null }
    const ctx = {
      inject(names, callback) {
        injected.push([...names])
        callback({
          remote: {
            desktopFiles: {
              open(request) {
                calls.push(request)
                return Promise.resolve({ ok: true })
              },
            },
          },
        })
      },
    }

    internals.installHostPathOpener(ctx, slot)

    assert.deepEqual(injected, [
      ['remote', 'remote:desktopFiles'],
      ['remote', 'remote.desktopFiles'],
    ])
    assert.equal(typeof slot.current, 'function')
    // The opener returns the whole RemoteResult so the caller can read the
    // failure code, instead of collapsing it to a boolean.
    assert.deepEqual(await slot.current('D:\\a\\b.html'), { ok: true })
    // `action` must be omitted: `'reveal'` is its only legal value, and anything
    // else is refused by the gateway, which reads as "the host could not open
    // this path" — the left click that silently stopped working on 0.3.
    assert.deepEqual(calls, [{ path: 'D:\\a\\b.html' }])
    assert.equal('action' in calls[0], false, 'the default application means no action field')
  })

  it('falls back to the 0.2.x Session Remote only when desktopFiles is absent', async () => {
    // One host has one of the two faces. Binding the old one unconditionally
    // would overwrite the newer binding; binding it never would strand 0.2.x.
    const calls = []
    const injected = []
    const slot = { current: null }
    internals.installLegacyHostPathOpener(
      {
        inject: (names, callback) => {
          injected.push([...names])
          callback({ remote: { session: { openWorkspacePath: (request) => { calls.push(request); return Promise.resolve({ ok: true }) } } } })
        },
      },
      slot,
    )
    assert.deepEqual(injected, [
      ['remote', 'remote:session'],
      ['remote', 'remote.session'],
    ])
    assert.deepEqual(await slot.current('D:\\a\\b.html'), { ok: true })
    assert.deepEqual(calls, [{ path: 'D:\\a\\b.html' }])

    // With a newer binding already in place, the legacy pass leaves it alone.
    const taken = { current: () => Promise.resolve({ ok: true }) }
    internals.installLegacyHostPathOpener(
      {
        inject: (_names, callback) => callback({ remote: { session: { openWorkspacePath: () => { throw new Error('should not bind') } } } }),
      },
      taken,
    )
    assert.notEqual(taken.current, undefined)
    assert.deepEqual(await taken.current('D:\\a\\b.html'), { ok: true })
  })

  it('turns a carrier rejection into a failure result instead of a bare rejection', async () => {
    const slot = { current: null }
    internals.installHostPathOpener(
      {
        inject: (names, callback) => callback({
          remote: {
            desktopFiles: {
              open() {
                throw new Error('carrier down')
              },
            },
          },
        }),
      },
      slot,
    )

    const result = await slot.current('D:\\a\\b.html')
    assert.equal(result.ok, false)
    assert.match(String(result.error?.message ?? result.error), /carrier down/u)
  })

  it('leaves the slot empty when the Session Remote lacks the opener', () => {
    const slot = { current: null }
    internals.installHostPathOpener(
      { inject: (names, callback) => callback({ remote: { session: {} } }) },
      slot,
    )
    assert.equal(slot.current, null)
  })

  it('survives a throwing injection', () => {
    const slot = { current: null }
    assert.doesNotThrow(() =>
      internals.installHostPathOpener(
        {
          inject() {
            throw new Error('client injection failed')
          },
        },
        slot,
      ),
    )
    assert.equal(slot.current, null)
  })

  it('does nothing at all when the master switch is off', () => {
    // "Off" has to mean off: no claim, no preventDefault, no preview attempt,
    // no context menu. The stock defect comes back with it — the link looks
    // clickable and does nothing — and that is the honest meaning of the
    // switch. Swallowing the click while also not opening anything would be
    // strictly worse than leaving it alone.
    const document = createClickDocument()
    const opened = []
    const previews = []
    internals.installLocalLinkOpener({
      document,
      getOpenPath: () => (path) => {
        opened.push(path)
        return Promise.resolve({ ok: true })
      },
      getPreviewPath: () => (sessionId, path) => {
        previews.push(path)
        return true
      },
      getOpenMode: () => ({ ...internals.defaultOpenMode(), enabled: false }),
    })

    const event = document.click(createAnchorTarget('file:///D:/a/report.md'))
    assert.deepEqual(opened, [], 'no Host open')
    assert.deepEqual(previews, [], 'no preview attempt')
    assert.equal(event.preventDefaultCalls, 0, 'the click is left alone')
    assert.equal(event.stopPropagationCalls, 0)
  })

  it('still routes when the switch is on', () => {
    // The other half of the pair: the same fixture with the switch on must
    // still take the click, or the test above would pass with the whole
    // opener removed.
    const document = createClickDocument()
    const opened = []
    internals.installLocalLinkOpener({
      document,
      getOpenPath: () => (path) => {
        opened.push(path)
        return Promise.resolve({ ok: true })
      },
      getPreviewPath: () => () => false,
      getOpenMode: () => internals.defaultOpenMode(),
    })
    const event = document.click(createAnchorTarget('file:///D:/a/report.md'))
    assert.deepEqual(opened, ['D:\\a\\report.md'])
    assert.equal(event.preventDefaultCalls, 1)
  })

  it('routes a previewable file to the preview and an HTML page to the Host', () => {
    // The preference reaches the actual gesture, not just decideOpenMode.
    const document = createClickDocument()
    const opened = []
    const previews = []
    internals.installLocalLinkOpener({
      document,
      getOpenPath: () => (path) => {
        opened.push(path)
        return Promise.resolve({ ok: true })
      },
      getPreviewPath: () => (sessionId, path) => {
        previews.push(path)
        return true
      },
      getOpenMode: () => internals.defaultOpenMode(),
    })

    // The preview path needs a Session: the resource address is scoped to one.
    document.click(createAnchoredTargetInSession('file:///D:/a/notes.md'))
    assert.deepEqual(previews, ['D:\\a\\notes.md'], 'markdown previews')
    assert.deepEqual(opened, [], 'and does not reach the Host')

    document.click(createAnchoredTargetInSession('file:///D:/a/report.html'))
    assert.deepEqual(previews, ['D:\\a\\notes.md'], 'html does not preview by default')
    assert.deepEqual(opened, ['D:\\a\\report.html'], 'html goes to the Host')
  })
})

describe('local-file link right-click menu', () => {
  /** Element double whose closest() walks a fixed ancestor map. */
  function createAncestorTarget(ancestors) {
    return {
      closest(selector) {
        return ancestors[selector] ?? null
      },
    }
  }

  /** Anchor double carrying one href. */
  function createAnchor(href) {
    return {
      href,
      getAttribute(name) {
        return name === 'href' ? href : null
      },
    }
  }

  /** Document double recording capture-phase contextmenu listeners. */
  function createMenuDocument(baseURI = 'https://127.0.0.1:10584/') {
    const listeners = []
    return {
      listeners,
      baseURI,
      addEventListener(type, fn, capture) {
        listeners.push({ type, fn, capture })
      },
      removeEventListener(type, fn) {
        const index = listeners.findIndex((entry) => entry.type === type && entry.fn === fn)
        if (index !== -1) listeners.splice(index, 1)
      },
      contextmenu(target, extra = {}) {
        const event = {
          target,
          clientX: 40,
          clientY: 60,
          defaultPrevented: false,
          preventDefaultCalls: 0,
          stopPropagationCalls: 0,
          preventDefault() {
            this.defaultPrevented = true
            this.preventDefaultCalls += 1
          },
          stopPropagation() {
            this.stopPropagationCalls += 1
          },
          ...extra,
        }
        for (const entry of [...listeners]) if (entry.type === 'contextmenu') entry.fn(event)
        return event
      },
    }
  }

  const HREF = 'file:///D:/reports/a.html'

  it('opens the built-in file target for a link inside a conversation', () => {
    const document = createMenuDocument()
    const opened = []
    const dispose = internals.installLocalLinkContextMenu({
      document,
      getContextMenus: () => ({ open: (target, point) => opened.push({ target, point }) }),
    })
    assert.equal(document.listeners[0].capture, true)

    const anchor = createAnchor(HREF)
    const sessionOwner = {
      getAttribute(name) {
        return name === 'data-conversation-session' ? 'session-abc' : null
      },
    }
    const target = createAncestorTarget({ 'a[href]': anchor, '[data-conversation-session]': sessionOwner })
    const event = document.contextmenu(target)

    assert.equal(event.preventDefaultCalls, 1)
    assert.deepEqual(opened, [
      { target: { kind: 'file', value: { sessionId: 'session-abc', path: 'D:\\reports\\a.html' } }, point: { x: 40, y: 60 } },
    ])

    dispose()
    assert.equal(document.listeners.length, 0)
  })

  it('carries a #L anchor as the line parameter', () => {
    const document = createMenuDocument()
    const opened = []
    internals.installLocalLinkContextMenu({
      document,
      getContextMenus: () => ({ open: (target) => opened.push(target) }),
    })
    const anchor = createAnchor('file:///D:/reports/a.md#L42-L50')
    const sessionOwner = { getAttribute: () => 'session-abc' }
    document.contextmenu(
      createAncestorTarget({ 'a[href]': anchor, '[data-conversation-session]': sessionOwner }),
    )

    assert.deepEqual(opened[0].value, { sessionId: 'session-abc', path: 'D:\\reports\\a.md', line: 42 })
  })

  it('falls back to the right sidebar surface for its Session id', () => {
    const document = createMenuDocument()
    const opened = []
    internals.installLocalLinkContextMenu({
      document,
      getContextMenus: () => ({ open: (target) => opened.push(target) }),
    })
    const anchor = createAnchor(HREF)
    const sidebarOwner = {
      getAttribute(name) {
        return name === 'data-sidebar-right-session' ? 'session-side' : null
      },
    }
    document.contextmenu(
      createAncestorTarget({ 'a[href]': anchor, '[data-sidebar-right-session]': sidebarOwner }),
    )

    assert.equal(opened[0].value.sessionId, 'session-side')
  })

  it('leaves http links, unknown schemes and unowned links to the browser menu', () => {
    const document = createMenuDocument()
    const opened = []
    internals.installLocalLinkContextMenu({
      document,
      getContextMenus: () => ({ open: (target) => opened.push(target) }),
    })
    const sessionOwner = { getAttribute: () => 'session-abc' }

    const http = document.contextmenu(
      createAncestorTarget({
        'a[href]': createAnchor('https://example.com/a.html'),
        '[data-conversation-session]': sessionOwner,
      }),
    )
    assert.equal(http.preventDefaultCalls, 0)

    const resource = document.contextmenu(
      createAncestorTarget({
        'a[href]': createAnchor('dsh-resource://file/session/s/x.md'),
        '[data-conversation-session]': sessionOwner,
      }),
    )
    assert.equal(resource.preventDefaultCalls, 0)

    // A file link outside any conversation has no Session to name in the target.
    const unowned = document.contextmenu(createAncestorTarget({ 'a[href]': createAnchor(HREF) }))
    assert.equal(unowned.preventDefaultCalls, 0)

    assert.deepEqual(opened, [])
  })

  it('keeps the native menu when the context-menu service is missing', () => {
    const document = createMenuDocument()
    internals.installLocalLinkContextMenu({ document, getContextMenus: () => null })
    const anchor = createAnchor(HREF)
    const sessionOwner = { getAttribute: () => 'session-abc' }
    const event = document.contextmenu(
      createAncestorTarget({ 'a[href]': anchor, '[data-conversation-session]': sessionOwner }),
    )

    // Claiming without a menu behind it would leave the user with nothing at all.
    assert.equal(event.preventDefaultCalls, 0)
  })

  it('does not reopen a gesture another handler already claimed', () => {
    const document = createMenuDocument()
    const opened = []
    internals.installLocalLinkContextMenu({
      document,
      getContextMenus: () => ({ open: (target) => opened.push(target) }),
    })
    const anchor = createAnchor(HREF)
    const sessionOwner = { getAttribute: () => 'session-abc' }
    const event = document.contextmenu(
      createAncestorTarget({ 'a[href]': anchor, '[data-conversation-session]': sessionOwner }),
      { defaultPrevented: true },
    )

    assert.equal(event.preventDefaultCalls, 0)
    assert.deepEqual(opened, [])
  })

  it('binds the context-menu service through a scoped injection', () => {
    const slot = { current: null }
    const service = { open() {} }
    internals.installContextMenuService(
      {
        inject(names, callback) {
          assert.deepEqual(names, ['contextMenus'])
          callback({ get: (name) => (name === 'contextMenus' ? service : null) })
        },
      },
      slot,
    )
    assert.equal(slot.current, service)
  })

  it('leaves the slot empty when the menu service is absent or the injection throws', () => {
    const absent = { current: null }
    internals.installContextMenuService({ inject: (names, cb) => cb({ get: () => null }) }, absent)
    assert.equal(absent.current, null)

    const throwing = { current: null }
    assert.doesNotThrow(() =>
      internals.installContextMenuService(
        {
          inject() {
            throw new Error('client injection failed')
          },
        },
        throwing,
      ),
    )
    assert.equal(throwing.current, null)
  })

  it('binds the workspace-files pre-check through a scoped injection', async () => {
    const calls = []
    const injected = []
    const slot = { current: null }
    internals.installPathVerifier(
      {
        inject(names, callback) {
          injected.push([...names])
          callback({
            remote: {
              workspaceFiles: {
                stat(sessionId, location) {
                  calls.push({ sessionId, location })
                  return Promise.resolve({ ok: true, value: { absolutePath: location.path } })
                },
              },
            },
          })
        },
      },
      slot,
    )

    assert.deepEqual(injected, [
      ['remote', 'remote:workspaceFiles'],
      ['remote', 'remote.workspaceFiles'],
    ])
    assert.equal(typeof slot.current, 'function')
    assert.deepEqual(await slot.current('session-abc', 'D:\\a\\b.html'), {
      ok: true,
      value: { absolutePath: 'D:\\a\\b.html' },
    })
    assert.deepEqual(calls, [{ sessionId: 'session-abc', location: { path: 'D:\\a\\b.html' } }])
  })

  it('retries the pre-check with the pre-0.4 string path only when the location shape is rejected', async () => {
    const calls = []
    const slot = { current: null }
    internals.installPathVerifier(
      {
        inject: (_names, callback) => callback({
          remote: {
            workspaceFiles: {
              stat(sessionId, argument) {
                calls.push({ sessionId, argument })
                if (typeof argument === 'string') return Promise.resolve({ ok: true, value: { absolutePath: argument } })
                return Promise.resolve({ ok: false, error: { code: 'gateway/internal' } })
              },
            },
          },
        }),
      },
      slot,
    )

    assert.deepEqual(await slot.current('session-old', 'D:\\a\\b.html'), {
      ok: true,
      value: { absolutePath: 'D:\\a\\b.html' },
    })
    assert.deepEqual(calls, [
      { sessionId: 'session-old', argument: { path: 'D:\\a\\b.html' } },
      { sessionId: 'session-old', argument: 'D:\\a\\b.html' },
    ])
  })

  it('keeps a definite not-found verdict from the location-shape pre-check', async () => {
    const calls = []
    const slot = { current: null }
    internals.installPathVerifier(
      {
        inject: (_names, callback) => callback({
          remote: {
            workspaceFiles: {
              stat(sessionId, argument) {
                calls.push({ sessionId, argument })
                return Promise.resolve({ ok: false, error: { code: 'workspace-file/not-found' } })
              },
            },
          },
        }),
      },
      slot,
    )

    assert.deepEqual(await slot.current('session-abc', 'D:\\a\\missing.html'), {
      ok: false,
      error: { code: 'workspace-file/not-found' },
    })
    assert.equal(calls.length, 1, 'the legacy shape is not tried for a real verdict')
  })

  it('uses the dotted Remote key on a host whose Cordis does not know the colon key', async () => {
    const calls = []
    const slot = { current: null }
    const ctx = {
      inject(names, callback) {
        // Pre-0.4: only the legacy injection ever resolves.
        if (names[1] !== 'remote.desktopFiles') return
        callback({
          remote: {
            desktopFiles: {
              open(request) {
                calls.push(request)
                return Promise.resolve({ ok: true })
              },
            },
          },
        })
      },
    }
    internals.installHostPathOpener(ctx, slot)
    assert.equal(typeof slot.current, 'function')
    assert.deepEqual(await slot.current('D:\\a\\b.html'), { ok: true })
    assert.deepEqual(calls, [{ path: 'D:\\a\\b.html' }])
  })

  it('leaves the verifier slot empty when the Remote is absent', () => {
    const slot = { current: null }
    internals.installPathVerifier(
      { inject: (names, callback) => callback({ remote: { workspaceFiles: {} } }) },
      slot,
    )
    assert.equal(slot.current, null)
  })

  it('reads the #L anchor without inventing one', () => {
    assert.equal(internals.lineFromHref('file:///D:/a.md#L7'), 7)
    assert.equal(internals.lineFromHref('file:///D:/a.md#L7-L9'), 7)
    assert.equal(internals.lineFromHref('file:///D:/a.md'), undefined)
    assert.equal(internals.lineFromHref('file:///D:/a.md#L0'), undefined)
    assert.equal(internals.lineFromHref('file:///D:/a.md#heading'), undefined)
    assert.equal(internals.lineFromHref(undefined), undefined)
  })
})

describe('refused-open feedback', () => {
  /** Translator double that prefixes keys, so a real lookup is visible. */
  const t = (key) => `T:${key}`

  it('names the reason from the Host failure code', () => {
    assert.equal(internals.failureKeyOf({ code: 'workspace-file/not-found' }), 'linkOpenNotFound')
    assert.equal(internals.failureKeyOf({ code: 'workspace-file/outside-workspace' }), 'linkOpenOutside')
    assert.equal(internals.failureKeyOf({ code: 'gateway/bad-request' }), 'linkOpenNoAccess')
    assert.equal(internals.failureKeyOf({ code: 'gateway/internal' }), 'linkOpenFailed')
    // An unrecognised or absent code still gets a general message.
    assert.equal(internals.failureKeyOf({ code: 'something/new' }), 'linkOpenFailed')
    assert.equal(internals.failureKeyOf(undefined), 'linkOpenFailed')
    assert.equal(internals.failureKeyOf(null), 'linkOpenFailed')
    assert.equal(internals.failureKeyOf('not-an-object'), 'linkOpenFailed')
  })

  it('stays silent when the user cancelled', () => {
    const notices = []
    const slot = { current: { notify: (text) => notices.push(text) } }

    internals.reportLinkFailure(slot, t, 'D:\\a.html', { code: 'gateway/cancelled' })

    // Complaining about the user's own cancellation is noise.
    assert.deepEqual(notices, [])
  })

  it('says the file is missing for a definite miss', () => {
    const notices = []
    const slot = { current: { notify: (text) => notices.push(text) } }

    internals.reportLinkFailure(slot, t, 'D:\\nope\\x.txt', { code: 'workspace-file/not-found' })

    assert.equal(notices.length, 1)
    assert.match(notices[0], /T:linkOpenNotFound/u)
    assert.match(notices[0], /D:\\nope\\x\.txt/u)
  })

  it('announces a refused path through the menu toast, with the path in it', () => {
    const notices = []
    const slot = { current: { notify: (text) => notices.push(text) } }

    internals.reportLinkFailure(slot, t, 'D:\\nope\\missing.txt')

    assert.equal(notices.length, 1)
    // The path is what distinguishes "the plugin is broken" from "the host said no".
    assert.match(notices[0], /T:linkOpenFailed/u)
    assert.match(notices[0], /D:\\nope\\missing\.txt/u)
  })

  it('falls back to the console when the menu service is missing', () => {
    const warnings = []
    const original = console.warn
    console.warn = (message) => warnings.push(message)
    try {
      internals.reportLinkFailure({ current: null }, t, 'E:\\setup\\x.py')
      internals.reportLinkFailure(null, t, 'E:\\setup\\x.py')
    } finally {
      console.warn = original
    }

    assert.equal(warnings.length, 2)
    assert.match(warnings[0], /\[workbench-plus\]/u)
    assert.match(warnings[0], /E:\\setup\\x\.py/u)
  })

  it('falls back to the console when notify throws', () => {
    const warnings = []
    const original = console.warn
    console.warn = (message) => warnings.push(message)
    try {
      internals.reportLinkFailure(
        {
          current: {
            notify() {
              throw new Error('toast unavailable')
            },
          },
        },
        t,
        'D:\\a.html',
      )
    } finally {
      console.warn = original
    }

    assert.equal(warnings.length, 1)
  })

  it('still reports when the path is empty and the translator is unavailable', () => {
    const notices = []
    const slot = { current: { notify: (text) => notices.push(text) } }

    assert.doesNotThrow(() =>
      internals.reportLinkFailure(slot, () => {
        throw new Error('locale unavailable')
      }, ''),
    )
    // Falls back to the English dictionary rather than surfacing a raw key.
    assert.equal(notices[0], internals.en.linkOpenFailed)
  })

  it('treats a synchronous refusal and a rejected promise alike', async () => {
    // Both shapes settle to one verdict: only `ok: true` is a success.
    const document = {
      baseURI: 'https://127.0.0.1:14415/',
      listeners: [],
      addEventListener(type, fn, capture) {
        this.listeners.push({ type, fn, capture })
      },
      removeEventListener() {
        this.listeners.length = 0
      },
    }
    const failures = []
    internals.installLocalLinkOpener({
      document,
      getOpenPath: () => () => false,
      onFailure: (path) => failures.push(path),
    })

    const anchor = { getAttribute: () => 'file:///D:/nope.txt' }
    const target = { closest: (s) => (s === 'a[href]' ? anchor : null) }
    const event = {
      target,
      button: 0,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true
      },
      stopPropagation() {},
    }
    for (const l of document.listeners) if (l.type === 'click') l.fn(event)
    await new Promise((resolve) => setImmediate(resolve))

    assert.deepEqual(failures, ['D:\\nope.txt'])
  })
})

describe('dock stylesheet', () => {
  it('contains the conversation-bottom dock contract and the resize handle', () => {
    assert.match(internals.DOCK_CSS, /@media \(min-width: 768px\)/u)
    assert.match(internals.DOCK_CSS, /data-rightbar-col/u)
    assert.match(internals.DOCK_CSS, /data-dsh-dock-handle/u)
    assert.match(internals.DOCK_CSS, /data-dsh-dock-center-col/u)
    assert.match(internals.DOCK_CSS, /position: absolute !important/u)
    assert.match(internals.DOCK_CSS, /padding-bottom: var\(--dsh-dock-row/u)
    assert.match(internals.DOCK_CSS, /left: var\(--dsh-dock-sidebar-width/u)
    assert.match(internals.DOCK_CSS, /data-rightbar-fullscreen/u)
    assert.match(internals.DOCK_CSS, /data-rightbar-collapsed/u)
    // The old full-page bottom row contract must be gone.
    assert.doesNotMatch(internals.DOCK_CSS, /grid-template-rows/u)
  })

  it('lays the guide out horizontally and scrolls it while docked at the bottom', () => {
    assert.match(internals.DOCK_CSS, /\[data-dsh-dock-position="bottom"\] \[data-sidebar-right-guide\]/u)
    assert.match(internals.DOCK_CSS, /flex-wrap: wrap !important/u)
    assert.match(internals.DOCK_CSS, /justify-content: flex-start !important/u)
    assert.match(internals.DOCK_CSS, /align-items: stretch !important/u)
    assert.match(internals.DOCK_CSS, /align-content: flex-start !important/u)
    assert.match(internals.DOCK_CSS, /overflow-y: auto/u)
    assert.match(internals.DOCK_CSS, /\[data-sidebar-right-guide\] > div \{[^}]*display: flex/u)
    assert.match(internals.DOCK_CSS, /\[data-sidebar-right-guide\] > div > \* \{[^}]*flex: 1 1 auto/u)
    assert.match(internals.DOCK_CSS, /\[data-sidebar-right-guide\] > span:first-child \{ display: none !important; \}/u)
    assert.match(internals.DOCK_CSS, /\[data-sidebar-right-guide\]::after \{ content: none !important; \}/u)
  })

  it('rotates the stock expand/collapse glyph only in bottom mode', () => {
    assert.match(internals.DOCK_CSS, /\[data-dsh-dock-position="bottom"\] \[data-sidebar-right-expand\] svg/u)
    assert.match(internals.DOCK_CSS, /\[data-dsh-dock-position="bottom"\] \[data-sidebar-right-toggle\] svg/u)
    assert.match(internals.DOCK_CSS, /transform: rotate\(90deg\) scaleX\(-1\)/u)
  })

  it('styles the top-strip Dock side control with theme tokens only', () => {
    assert.match(internals.DOCK_CSS, /\.wbp-dock-side \{/u)
    assert.match(internals.DOCK_CSS, /\.wbp-dock-sideBtn\[aria-checked="true"\]/u)
    assert.match(internals.DOCK_CSS, /\.wbp-dock-sideBtn::after \{/u)
    assert.match(internals.DOCK_CSS, /content: attr\(data-wbp-dock-tip\)/u)
    assert.match(internals.DOCK_CSS, /background: var\(--dsw-alias-tooltip-bg\)/u)
    assert.match(internals.DOCK_CSS, /color: var\(--dsw-alias-tooltip-label\)/u)
    assert.match(internals.DOCK_CSS, /border-color: var\(--dsw-alias-state-business-primary\)/u)
    assert.match(internals.DOCK_CSS, /background: color-mix\(in srgb, var\(--dsw-alias-state-business-primary\) 12%, transparent\)/u)
    assert.match(internals.DOCK_CSS, /@media \(prefers-reduced-motion: reduce\) \{ \.wbp-dock-sideBtn::after \{ transition: none; \} \}/u)
    for (const selector of ['.wbp-dock-side', '.wbp-dock-sideBtn']) {
      const block = internals.DOCK_CSS.slice(
        internals.DOCK_CSS.indexOf(selector),
        internals.DOCK_CSS.indexOf(selector) + 2600,
      )
      assert.doesNotMatch(block.slice(0, selector.length * 12), /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/iu)
    }
  })
})

describe('plugin wiring', () => {
  it('registers the locale dictionary and the guide action slot without a DOM', () => {
    const calls = { effects: [], locale: null, bound: null, slots: [], registered: [] }
    const ctx = {
      locale: {
        register(namespace, dictionaries) {
          calls.locale = { namespace, dictionaries }
          return () => {}
        },
        bind(namespace) {
          calls.bound = namespace
          return (key) => `T:${key}`
        },
      },
      slots: {
        inject(name, factory) {
          calls.slots.push(name)
          factory()
          return () => {}
        },
        register(definitionValue, component) {
          calls.registered.push({ definition: definitionValue, component })
          return () => {}
        },
      },
      effect(fn, label) {
        const cleanup = fn()
        calls.effects.push({ label, cleanup })
        return cleanup
      },
    }
    assert.doesNotThrow(() => client.apply(ctx))
    assert.equal(calls.locale.namespace, 'workbenchPlus')
    assert.deepEqual(Object.keys(calls.locale.dictionaries.zh), Object.keys(calls.locale.dictionaries.en))
    assert.equal(calls.bound, 'workbenchPlus')
    assert.deepEqual(calls.slots, [
      'sidebar.footer.action',
      'settings.section',
      'settings.section.icon',
    ])
    // 0.9.26 retires the "More tools" docking rows: the right-strip Dock side
    // control is the only position switch and the guide action slot stays free
    // for other plugins.
    assert.equal(calls.registered.some(
      (entry) => entry.definition.name === 'sidebar.right.tab.guide.actions',
    ), false)
    assert.deepEqual(calls.effects.map((entry) => entry.label), BASE_EFFECT_LABELS)
    assert.equal(typeof calls.effects[0].cleanup, 'function')
  })
})

// ==========================================================================
// Regression tests: keepMounted supplement, menu contract, dock lifecycle.
// These are appended on purpose; the original 22 tests above stay untouched.
// ==========================================================================

// == Shared test doubles for the client wiring =============================

/** Locale service double: registration succeeds, translation falls back. */
function createLocaleStub() {
  const calls = { registered: [], bound: null }
  return {
    calls,
    register(namespace, dictionaries) {
      calls.registered.push({ namespace, dictionaries })
      return () => {}
    },
    bind(namespace) {
      calls.bound = namespace
      return (key) => key
    },
  }
}

/** Slot service double: captures injected slot names and registrations. */
function createSlotsStub() {
  const state = { injected: [], registrations: [] }
  return {
    state,
    inject(name, factory) {
      state.injected.push(name)
      return factory()
    },
    register(definition, component) {
      state.registrations.push({ definition, component })
      return () => {}
    },
  }
}

/**
 * Client plugin context double. `effect` and `inject` run synchronously,
 * mirroring the client runtime the hand-written module bundle assumes.
 */
function createClientCtx(options = {}) {
  const effects = []
  const injectedServices = []
  const ctx = {
    effects,
    injectedServices,
    locale: options.locale ?? createLocaleStub(),
    slots: options.slots ?? createSlotsStub(),
    effect(fn, label) {
      const cleanup = fn()
      effects.push({ label, cleanup })
      return cleanup
    },
  }
  if (options.withoutInject !== true) {
    ctx.inject = options.inject ?? function inject(names, callback) {
      injectedServices.push([...names])
      callback(options.scope ?? createScope(null))
    }
  }
  return ctx
}

/** KeepMounted scope double: `get` resolves services, `effect` records cleanup. */
function createScope(tabs, options = {}) {
  const effectCleanups = []
  const scope = {
    effectCleanups,
    effect(fn, label) {
      const cleanup = fn()
      effectCleanups.push({ label, cleanup })
      return cleanup
    },
  }
  if (options.getThrows === true) {
    scope.get = () => {
      throw new Error('client service unavailable')
    }
  } else if (options.noGet === true) {
    if (options.propertyTabs !== undefined) scope.sidebarRightTabs = options.propertyTabs
  } else {
    scope.get = (name) => (name === 'sidebarRightTabs' ? tabs : null)
  }
  return scope
}

/** Tab registry double exposing get/subscribe plus a publish() test helper. */
function createTabsRegistry(initialDefinition, options = {}) {
  const state = {
    definition: initialDefinition,
    listeners: new Set(),
    getCalls: 0,
    subscribeCalls: 0,
    unsubscribeCalls: 0,
  }
  return {
    state,
    get(id) {
      state.getCalls += 1
      if (options.getThrows === true) throw new Error('tab registry unavailable')
      return id === 'terminal' ? state.definition : null
    },
    subscribe(listener) {
      state.subscribeCalls += 1
      if (options.subscribeThrows === true) throw new Error('subscribe unavailable')
      state.listeners.add(listener)
      return () => {
        state.unsubscribeCalls += 1
        state.listeners.delete(listener)
      }
    },
    publish(next) {
      state.definition = next
      for (const listener of [...state.listeners]) listener()
    },
  }
}

/** Host ConfigForm double: snapshot store, subscribers and recorded writes. */
function createConfigFormStub(options = {}) {
  const listeners = new Set()
  const writes = []
  let snapshot = {
    status: options.status ?? 'ready',
    value: options.value === undefined ? { linkEnabled: true, shellEnabled: true } : options.value,
    base: options.base ?? {},
    user: options.user ?? {},
    revision: options.revision ?? 1,
    writable: options.writable !== false,
  }
  const emit = () => {
    for (const listener of [...listeners]) listener()
  }
  const form = {
    writes,
    listeners,
    getSnapshot() {
      return snapshot
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    set(field, value) {
      writes.push([field, value])
      if (typeof options.set === 'function') return options.set(field, value, form)
      form.updateValue(field, value)
      return Promise.resolve(options.accepted !== false)
    },
    mutate(ops) {
      writes.push(['mutate', ops])
      if (typeof options.mutate === 'function') return options.mutate(ops, form)
      return Promise.resolve(false)
    },
    update(patch) {
      snapshot = { ...snapshot, ...patch }
      emit()
    },
    updateValue(field, value) {
      form.update({ value: { ...(snapshot.value || {}), [field]: value } })
    },
    publish(next) {
      snapshot = next
      emit()
    },
  }
  return form
}

/** Minimal client context for Host-backed settings integration tests. */
function createHostSettingsHarness(options = {}) {
  const form = options.form ?? createConfigFormStub(options.formOptions ?? {})
  const storage = createFakeStorage({
    'dsh.workbench-plus.v1': JSON.stringify(options.prefs ?? {}),
  })
  const ctx = createClientCtx()
  const formCalls = []
  ctx.configForms = {
    get(id) {
      formCalls.push(id)
      return id === internals.ENTRY_ID ? form : null
    },
  }
  return { form, storage, ctx, formCalls }
}

/** The settings section's injected handler set. */
function settingsInjectOf(ctx) {
  return ctx.slots.state.registrations.find(
    (entry) => entry.definition.name === 'settings.section',
  ).definition.inject()
}

/** Run effect cleanups newest-first, the way a real plugin disposal does. */
function runCleanups(entries) {
  for (const entry of [...entries].reverse()) {
    if (typeof entry.cleanup === 'function') entry.cleanup()
  }
}

/** Locate one effect entry by its registered label. */
function findEffect(ctx, label) {
  return ctx.effects.find((entry) => entry.label === label)
}

// == keepMounted supplement ================================================

describe('terminal keepMounted supplement', () => {
  it('sets keepMounted on the built-in terminal definition and restores it on dispose', () => {
    const definition = { title: 'Terminal', keepMounted: false }
    const tabs = createTabsRegistry(definition)
    const scope = createScope(tabs)
    const ctx = createClientCtx({ scope })

    client.apply(ctx)

    // Seven scoped bindings now exist: the terminal tab registry, the
    // desktopFiles Remote that opens local-file links, the legacy Session
    // Remote used on 0.2.x, the workspace-files Remote that pre-checks them,
    // and DSH's context-menu service that supplies the right-click file menu.
    // Each Remote namespace registers both the 0.4 colon key and the older
    // dotted key; one binding body runs whichever key resolves first.
    assert.deepEqual(ctx.injectedServices, [
      ['sidebarRightTabs'],
      ['remote', 'remote:desktopFiles'],
      ['remote', 'remote.desktopFiles'],
      ['remote', 'remote:session'],
      ['remote', 'remote.session'],
      ['remote', 'remote:workspaceFiles'],
      ['remote', 'remote.workspaceFiles'],
      ['contextMenus'],
    ])
    assert.equal(tabs.state.getCalls >= 1, true)
    assert.equal(definition.keepMounted, true)
    assert.equal(tabs.state.subscribeCalls, 1)
    assert.equal(tabs.state.listeners.size, 1)
    assert.equal(scope.effectCleanups.length, 1)
    assert.equal(scope.effectCleanups[0].label, 'workbench-plus: terminal keepMounted')

    runCleanups(scope.effectCleanups)

    assert.equal(definition.keepMounted, false)
    assert.equal(tabs.state.unsubscribeCalls, 1)
    assert.equal(tabs.state.listeners.size, 0)
  })

  it('removes the added flag when the definition had no own keepMounted', () => {
    const definition = { title: 'Terminal' }
    const tabs = createTabsRegistry(definition)
    const scope = createScope(tabs)
    const ctx = createClientCtx({ scope })

    client.apply(ctx)

    assert.equal(Object.prototype.hasOwnProperty.call(definition, 'keepMounted'), true)
    assert.equal(Object.keys(definition).includes('keepMounted'), true)

    runCleanups(scope.effectCleanups)

    assert.equal(Object.prototype.hasOwnProperty.call(definition, 'keepMounted'), false)
    assert.equal('keepMounted' in definition, false)
  })

  it('re-applies keepMounted when the registry publishes a new definition', () => {
    const first = { title: 'v1', keepMounted: 'legacy' }
    const tabs = createTabsRegistry(first)
    const scope = createScope(tabs)
    const ctx = createClientCtx({ scope })

    client.apply(ctx)
    assert.equal(first.keepMounted, true)

    const second = { title: 'v2' }
    tabs.publish(second)
    assert.equal(first.keepMounted, 'legacy')
    assert.equal(second.keepMounted, true)

    tabs.publish(second)
    assert.equal(second.keepMounted, true)
    assert.deepEqual(tabs.state.definition, second)

    runCleanups(scope.effectCleanups)

    assert.equal(Object.prototype.hasOwnProperty.call(second, 'keepMounted'), false)
    assert.equal(first.keepMounted, 'legacy')
    assert.equal(tabs.state.unsubscribeCalls, 1)

    const late = { title: 'v3' }
    tabs.publish(late)
    assert.equal(Object.prototype.hasOwnProperty.call(late, 'keepMounted'), false)
  })
})

// == keepMounted fail-open ================================================

describe('terminal keepMounted fail-open', () => {
  it('leaves a frozen definition untouched', () => {
    const definition = Object.freeze({ title: 'Terminal' })
    const tabs = createTabsRegistry(definition)
    const scope = createScope(tabs)
    const ctx = createClientCtx({ scope })

    assert.doesNotThrow(() => client.apply(ctx))

    assert.equal(Object.isFrozen(definition), true)
    assert.equal('keepMounted' in definition, false)
    assert.equal(tabs.state.subscribeCalls, 1)

    assert.doesNotThrow(() => runCleanups(scope.effectCleanups))
    assert.equal('keepMounted' in definition, false)
    assert.equal(tabs.state.unsubscribeCalls, 1)
  })

  it('ignores a tab registry whose get throws', () => {
    const definition = { title: 'Terminal' }
    const tabs = createTabsRegistry(definition, { getThrows: true })
    const scope = createScope(tabs)
    const ctx = createClientCtx({ scope })

    assert.doesNotThrow(() => client.apply(ctx))

    assert.equal(Object.prototype.hasOwnProperty.call(definition, 'keepMounted'), false)
    assert.doesNotThrow(() => runCleanups(scope.effectCleanups))
    assert.equal(Object.prototype.hasOwnProperty.call(definition, 'keepMounted'), false)
  })

  it('does nothing when the scope cannot provide sidebarRightTabs', () => {
    const scope = createScope(null, { getThrows: true })
    const ctx = createClientCtx({ scope })

    assert.doesNotThrow(() => client.apply(ctx))

    assert.equal(scope.effectCleanups.length, 0)
    assert.deepEqual(ctx.effects.map((entry) => entry.label), BASE_EFFECT_LABELS)
  })

  it('does nothing when sidebarRightTabs resolves to null', () => {
    const scope = createScope(null)
    const ctx = createClientCtx({ scope })

    assert.doesNotThrow(() => client.apply(ctx))

    assert.equal(scope.effectCleanups.length, 0)
    assert.deepEqual(ctx.effects.map((entry) => entry.label), BASE_EFFECT_LABELS)
  })

  it('survives ctx.inject throwing', () => {
    const ctx = createClientCtx({
      inject() {
        throw new Error('client injection failed')
      },
    })

    assert.doesNotThrow(() => client.apply(ctx))
    assert.deepEqual(ctx.injectedServices, [])
  })

  it('survives a tabs.subscribe that throws', () => {
    const definition = { keepMounted: false }
    const tabs = createTabsRegistry(definition, { subscribeThrows: true })
    const scope = createScope(tabs)
    const ctx = createClientCtx({ scope })

    assert.doesNotThrow(() => client.apply(ctx))
    assert.equal(definition.keepMounted, true)

    assert.doesNotThrow(() => runCleanups(scope.effectCleanups))
    assert.equal(definition.keepMounted, false)
  })

  it('falls back to the scope property when get is missing', () => {
    const definition = { title: 'Terminal' }
    const tabs = createTabsRegistry(definition)
    const scope = createScope(null, { noGet: true, propertyTabs: tabs })
    const ctx = createClientCtx({ scope })

    client.apply(ctx)

    assert.equal(definition.keepMounted, true)
    assert.equal(scope.effectCleanups.length, 1)

    runCleanups(scope.effectCleanups)
    assert.equal(Object.prototype.hasOwnProperty.call(definition, 'keepMounted'), false)
  })
})

// == Retired More-tools dock rows ======================================

describe('retired More-tools dock rows', () => {
  it('no longer registers any docking action in the guide actions slot', () => {
    const ctx = createClientCtx()

    client.apply(ctx)

    assert.deepEqual(ctx.slots.state.injected, [
      'sidebar.footer.action',
      'settings.section',
      'settings.section.icon',
    ])
    assert.equal(ctx.slots.state.registrations.some(
      (entry) => entry.definition.name === 'sidebar.right.tab.guide.actions',
    ), false)
    assert.equal(ctx.slots.state.registrations.some(
      (entry) => entry.definition.id === 'workbench-plus-dock',
    ), false)
  })

  it('does not touch or depend on the guide actions slot', () => {
    const slotInjections = []
    let guideCalls = 0
    const slots = {
      inject(name, factory) {
        slotInjections.push(name)
        if (name === 'sidebar.right.tab.guide.actions') {
          guideCalls += 1
          throw new Error('the guide action seat is gone')
        }
        return factory()
      },
      register() {
        return () => {}
      },
    }
    const ctx = createClientCtx({ slots })

    assert.doesNotThrow(() => client.apply(ctx))
    assert.equal(guideCalls, 0, 'the retired slot is never even injected')
    assert.deepEqual(slotInjections, [
      'sidebar.footer.action',
      'settings.section',
      'settings.section.icon',
    ])
  })

  it('does not break startup when another slot registration throws', () => {
    const slotInjections = []
    const warnings = []
    const slots = {
      inject(name, factory) {
        slotInjections.push(name)
        return factory()
      },
      register() {
        throw new Error('slot registry rejected the row')
      },
    }
    const ctx = createClientCtx({ slots })
    const originalWarn = console.warn
    console.warn = (...args) => {
      warnings.push(args)
    }
    try {
      assert.doesNotThrow(() => client.apply(ctx))
    } finally {
      console.warn = originalWarn
    }

    assert.deepEqual(slotInjections, [
      'sidebar.footer.action',
      'settings.section',
      'settings.section.icon',
    ])
    // A host that does not declare a slot never calls `inject`, so a rejection
    // here is a real failure and each seat reports its own case.
    assert.equal(warnings.length, 3)
    assert.match(String(warnings[0][0]), /status bar registration failed/u)
    assert.match(String(warnings[1][0]), /settings section registration failed/u)
    assert.match(String(warnings[2][0]), /settings icon registration failed/u)
    assert.deepEqual(ctx.effects.map((entry) => entry.label), BASE_EFFECT_LABELS)
    assert.equal(typeof ctx.effects[0].cleanup, 'function')
  })
})

// == Plugin export contract ==============================================

describe('plugin exports', () => {
  it('declares the injected services, the internals surface and the copy', () => {
    assert.deepEqual(client.inject, ['slots', 'locale', 'configForms'])
    assert.equal(typeof client.apply, 'function')
    assert.equal(internals.PACKAGE_ID, 'dsh-workbench-plus')
    assert.equal(internals.LOCALE_NAMESPACE, 'workbenchPlus')
    assert.equal(internals.STORAGE_KEY, 'dsh.workbench-plus.v1')
    assert.equal(internals.POSITION_ATTRIBUTE, 'data-dsh-dock-position')
    assert.match(internals.DOCK_CSS, /--dsh-dock-sidebar-width/u)
    assert.equal(internals.zh.resizeAria, '调整面板高度')
    assert.equal(internals.en.resizeAria, 'Resize panel')
    assert.deepEqual(Object.keys(internals.zh).sort(), Object.keys(internals.en).sort())
  })
})

// == Minimal fake DOM for the dock controller =============================

/** Style double with the setProperty/removeProperty surface used by client.js. */
function createFakeStyle() {
  const properties = new Map()
  return {
    properties,
    gridTemplateColumns: '',
    setProperty(name, value) {
      properties.set(String(name), String(value))
    },
    removeProperty(name) {
      const key = String(name)
      if (!properties.has(key)) return undefined
      properties.delete(key)
      return ''
    },
    getPropertyValue(name) {
      return properties.get(String(name)) ?? ''
    },
  }
}

/** Element double covering attributes, listeners, children and the bounding rect. */
function createFakeElement(tagName) {
  const attributes = new Map()
  const listeners = new Map()
  const rect = { height: 0, width: 0, top: 0, left: 0, bottom: 0, right: 0 }
  const element = {
    tagName: String(tagName).toUpperCase(),
    nodeType: 1,
    parentElement: null,
    children: [],
    style: createFakeStyle(),
    isConnected: true,
    textContent: '',
    _rect: rect,
    _attributes: attributes,
    _listeners: listeners,
    get previousElementSibling() {
      if (element.parentElement === null) return null
      const index = element.parentElement.children.indexOf(element)
      return index > 0 ? element.parentElement.children[index - 1] : null
    },
    setAttribute(name, value) {
      attributes.set(String(name), String(value))
    },
    getAttribute(name) {
      const key = String(name)
      return attributes.has(key) ? attributes.get(key) : null
    },
    hasAttribute(name) {
      return attributes.has(String(name))
    },
    removeAttribute(name) {
      attributes.delete(String(name))
    },
    addEventListener(type, listener) {
      const key = String(type)
      if (!listeners.has(key)) listeners.set(key, [])
      listeners.get(key).push(listener)
    },
    removeEventListener(type, listener) {
      const list = listeners.get(String(type)) ?? []
      const index = list.indexOf(listener)
      if (index >= 0) list.splice(index, 1)
    },
    dispatch(type, event = {}) {
      for (const listener of [...(listeners.get(String(type)) ?? [])]) listener(event)
    },
    appendChild(child) {
      if (child.parentElement !== null) child.parentElement.removeChild(child)
      child.parentElement = element
      child.isConnected = true
      element.children.push(child)
      return child
    },
    insertBefore(child, reference) {
      if (reference === null || reference === undefined) return element.appendChild(child)
      const index = element.children.indexOf(reference)
      if (index < 0) throw new Error('insertBefore: reference is not a child of the parent')
      if (child.parentElement !== null) child.parentElement.removeChild(child)
      child.parentElement = element
      child.isConnected = true
      element.children.splice(element.children.indexOf(reference), 0, child)
      return child
    },
    removeChild(child) {
      const index = element.children.indexOf(child)
      if (index >= 0) element.children.splice(index, 1)
      if (child.parentElement === element) child.parentElement = null
      child.isConnected = false
      return child
    },
    remove() {
      if (element.parentElement !== null) element.parentElement.removeChild(element)
      element.isConnected = false
    },
    getBoundingClientRect() {
      return { ...rect }
    },
    setPointerCapture() {},
    releasePointerCapture() {},
    focus() {},
  }
  return element
}

/** Document double resolving the rightbar column and the plugin style tag. */
function createFakeDocument(nodes = {}) {
  const head = createFakeElement('head')
  const body = createFakeElement('body')
  const documentElement = createFakeElement('html')
  const document = {
    head,
    body,
    documentElement,
    nodes,
    createElement(tagName) {
      return createFakeElement(tagName)
    },
    createElementNS(namespace, tagName) {
      return createFakeElement(tagName)
    },
    querySelector(selector) {
      if (selector === '[data-rightbar-col]') return nodes.rightbarCol ?? null
      const styleSelector = /^style\[data-plugin-css="(.+)"\]$/u.exec(selector)
      if (styleSelector !== null) {
        return (
          head.children.find((child) => child.getAttribute('data-plugin-css') === styleSelector[1]) ??
          null
        )
      }
      return null
    },
    querySelectorAll(selector) {
      if (selector === '[data-dockkit-strip-chrome]') return nodes.dockSideChromes ?? []
      return []
    },
  }
  return document
}

/** Window double with innerHeight, resize listeners and getComputedStyle. */
function createFakeWindow(innerHeight = 900) {
  const listeners = new Map()
  const window = {
    innerHeight,
    _listeners: listeners,
    addEventListener(type, listener) {
      const key = String(type)
      if (!listeners.has(key)) listeners.set(key, [])
      listeners.get(key).push(listener)
    },
    removeEventListener(type, listener) {
      const list = listeners.get(String(type)) ?? []
      const index = list.indexOf(listener)
      if (index >= 0) list.splice(index, 1)
    },
    dispatch(type, event = {}) {
      for (const listener of [...(listeners.get(String(type)) ?? [])]) listener(event)
    },
    getComputedStyle() {
      return { gridTemplateColumns: '' }
    },
  }
  return window
}

/** MutationObserver double recording observe()/disconnect() calls. */
function createFakeMutationObserver() {
  const instances = []
  function FakeMutationObserver(callback) {
    const instance = {
      callback,
      observeCalls: [],
      disconnectCalls: 0,
      observe(target, options) {
        instance.observeCalls.push({ target, options })
      },
      disconnect() {
        instance.disconnectCalls += 1
      },
    }
    instances.push(instance)
    return instance
  }
  FakeMutationObserver.instances = instances
  return FakeMutationObserver
}

/** setInterval/clearInterval double so the heartbeat never leaks a real timer. */
function createFakeClock() {
  const intervals = new Map()
  let nextId = 1
  return {
    intervals,
    setInterval(callback, delay) {
      const id = nextId
      nextId += 1
      intervals.set(id, { callback, delay })
      return id
    },
    clearInterval(id) {
      intervals.delete(id)
    },
    tickAll() {
      for (const entry of [...intervals.values()]) entry.callback()
    },
  }
}

/** requestAnimationFrame double that defers work until flush(). */
function createFakeRaf() {
  const pending = new Map()
  let nextId = 1
  return {
    pending,
    requestAnimationFrame(callback) {
      const id = nextId
      nextId += 1
      pending.set(id, callback)
      return id
    },
    cancelAnimationFrame(id) {
      pending.delete(id)
    },
    flush() {
      const callbacks = [...pending.values()]
      pending.clear()
      for (const callback of callbacks) callback()
    },
  }
}

/** Storage double backed by a Map. */
function createFakeStorage(initial = {}) {
  const values = new Map(Object.entries(initial))
  return {
    values,
    getItem(key) {
      return values.has(key) ? values.get(key) : null
    },
    setItem(key, value) {
      values.set(key, String(value))
    },
    removeItem(key) {
      values.delete(key)
    },
  }
}

/**
 * Build the frame/rightbar shell the dock controller expects plus the globals
 * it touches (document, window, MutationObserver, timers, rAF, storage).
 */
function createDockEnvironment(options = {}) {
  const document = createFakeDocument()
  const frame = createFakeElement('div')
  const center = createFakeElement('div')
  const column = createFakeElement('div')
  frame.appendChild(center)
  frame.appendChild(column)
  frame.style.gridTemplateColumns = '280px minmax(0px, 1fr) minmax(0px, 630px)'
  frame._rect.height = options.frameHeight ?? 900
  center._rect.height = options.centerHeight ?? 700
  column._rect.height = options.dockHeight ?? 500
  column._rect.width = 630
  document.nodes.rightbarCol = column

  const prefs = options.prefs ?? { position: 'bottom', height: 420 }
  const storage = createFakeStorage({
    'dsh.workbench-plus.v1': JSON.stringify(prefs),
  })
  const clock = createFakeClock()
  const raf = createFakeRaf()
  const MutationObserver = createFakeMutationObserver()
  const window = createFakeWindow(options.innerHeight ?? 900)
  const globals = {
    document,
    window,
    MutationObserver,
    localStorage: storage,
    requestAnimationFrame: raf.requestAnimationFrame,
    cancelAnimationFrame: raf.cancelAnimationFrame,
    setInterval: clock.setInterval,
    clearInterval: clock.clearInterval,
  }
  return { document, frame, center, column, storage, clock, raf, MutationObserver, window, globals }
}

/**
 * Add one fake Dockkit right-sidebar tab strip: tabs, fill, the host's split
 * control, and the strip-chrome node the host renders last. Returned pieces are
 * the anchors the Dock side control must sit between.
 */
function attachDockSideStrip(env) {
  const strip = createFakeElement('div')
  strip.appendChild(createFakeElement('div'))
  strip.appendChild(createFakeElement('div'))
  const split = createFakeElement('span')
  split.setAttribute('data-dockkit-split-control', '')
  split.appendChild(createFakeElement('button'))
  strip.appendChild(split)
  const chrome = createFakeElement('div')
  chrome.setAttribute('data-dockkit-strip-chrome', '')
  chrome.appendChild(createFakeElement('button'))
  strip.appendChild(chrome)
  env.document.body.appendChild(strip)
  if (!Array.isArray(env.document.nodes.dockSideChromes)) env.document.nodes.dockSideChromes = []
  env.document.nodes.dockSideChromes.push(chrome)
  return { strip, split, chrome }
}

/** Dock environment with one or more top-strip fixtures already in the DOM. */
function createDockSideEnvironment(options = {}) {
  const env = createDockEnvironment(options)
  const strips = []
  const count = options.strips ?? 1
  for (let index = 0; index < count; index++) strips.push(attachDockSideStrip(env))
  return { ...env, strips }
}

/** Install globals for one test and always restore the previous values. */
function withFakeGlobals(globals, callback) {
  const previous = new Map()
  for (const [name, value] of Object.entries(globals)) {
    previous.set(name, { exists: name in globalThis, value: globalThis[name] })
    globalThis[name] = value
  }
  const restore = () => {
    for (const [name, record] of previous) {
      if (record.exists) globalThis[name] = record.value
      else delete globalThis[name]
    }
  }
  try {
    const result = callback()
    // Async tests (the Host-backed switch waits for a write to settle) must
    // keep the fakes installed until their promise finishes, not just until
    // the callback returns the promise.
    if (result !== null && typeof result === "object" && typeof result.then === "function") {
      return Promise.resolve(result).finally(restore)
    }
    restore()
    return result
  } catch (error) {
    restore()
    throw error
  }
}

// == Dock controller DOM lifecycle =======================================

describe('dock controller DOM lifecycle', () => {
  it('boots the dock from persisted preferences and tears down cleanly', () => {
    const env = createDockEnvironment({ prefs: { position: 'bottom', height: 420 } })

    withFakeGlobals(env.globals, () => {
      const ctx = createClientCtx()
      assert.doesNotThrow(() => client.apply(ctx))

      // The plugin stylesheet is inserted once.
      assert.equal(env.document.head.children.length, 1)
      const style = env.document.head.children[0]
      assert.equal(style.getAttribute('data-plugin-css'), 'dsh-workbench-plus/dock.css')
      assert.equal(style.getAttribute('data-plugin'), 'dsh-workbench-plus')
      assert.equal(style.textContent, `${internals.DOCK_CSS}\n${internals.BAR_CSS}`)

      // The frame carries the position attribute and the root CSS variables.
      assert.equal(env.frame.getAttribute('data-dsh-dock-position'), 'bottom')
      assert.equal(
        env.frame.style.getPropertyValue('--dsh-dock-height'),
        '420px',
      )
      assert.equal(
        env.frame.style.getPropertyValue('--dsh-dock-sidebar-width'),
        '280px',
      )

      // Conversation column padding marker and resize handle.
      assert.equal(env.center.hasAttribute('data-dsh-dock-center-col'), true)
      const handle = env.column.children.find((child) => child.hasAttribute('data-dsh-dock-handle'))
      assert.ok(handle !== undefined)
      assert.equal(handle.parentElement, env.column)
      assert.equal(handle.getAttribute('role'), 'separator')
      assert.equal(handle.getAttribute('aria-orientation'), 'horizontal')
      assert.equal(handle.getAttribute('tabindex'), '0')
      assert.equal(handle.getAttribute('aria-label'), 'Resize panel')
      assert.equal(handle.getAttribute('aria-description'), internals.en.resizeAriaHint)
      assert.equal(handle.getAttribute('aria-valuemin'), '160')
      assert.equal(handle.getAttribute('aria-valuemax'), '675')
      assert.equal(handle.getAttribute('aria-valuenow'), '420')

      // Frame style changes are observed, the rightbar column is watched for
      // Dock side chrome, and the heartbeat is running.
      const frameObserver = env.MutationObserver.instances.find(
        (instance) => instance.observeCalls[0]?.target === env.frame,
      )
      assert.ok(frameObserver !== undefined)
      assert.equal(frameObserver.observeCalls.length, 1)
      assert.deepEqual(frameObserver.observeCalls[0].options, {
        attributes: true,
        attributeFilter: ['style'],
      })
      assert.ok(env.MutationObserver.instances.some(
        (instance) => instance.observeCalls[0]?.target === env.column,
      ))
      assert.equal(env.MutationObserver.instances.length, 2)
      assert.equal(env.clock.intervals.size, 1)
      assert.equal([...env.clock.intervals.values()][0].delay, 1000)

      // A heartbeat re-entry is idempotent: no duplicate handle or observer.
      assert.doesNotThrow(() => env.clock.tickAll())
      assert.equal(env.column.children.length, 1)
      assert.equal(env.MutationObserver.instances.length, 2)

      // Dispose removes every marker, the stylesheet and the listeners.
      const dockEffect = findEffect(ctx, 'workbench-plus: dock')
      assert.ok(dockEffect !== undefined)
      assert.doesNotThrow(() => ctx.effects.forEach((entry) => entry.cleanup?.()))

      assert.equal(env.frame.hasAttribute('data-dsh-dock-position'), false)
      assert.equal(env.frame.hasAttribute('data-dsh-dock-dragging'), false)
      assert.equal(env.document.head.children.length, 0)
      assert.equal(
        env.frame.style.getPropertyValue('--dsh-dock-height'),
        '',
      )
      assert.equal(
        env.frame.style.getPropertyValue('--dsh-dock-sidebar-width'),
        '',
      )
      assert.equal(env.center.hasAttribute('data-dsh-dock-center-col'), false)
      assert.equal(env.column.children.length, 0)
      assert.equal(handle.isConnected, false)
      assert.equal(env.clock.intervals.size, 0)
      assert.equal(env.MutationObserver.instances.every((instance) => instance.disconnectCalls === 1), true)
      assert.equal((env.window._listeners.get('resize') ?? []).length, 0)
    })
  })

  it('turns the dock off and back on through the right-sidebar switches', async () => {
    const env = createDockEnvironment({ prefs: { position: 'bottom', height: 420 } })
    const key = 'dsh.workbench-plus.v1'
    await withFakeGlobals(env.globals, async () => {
      const ctx = createClientCtx()
      const writes = []
      ctx.configForms = {
        get(id) {
          return {
            set(field, value) {
              writes.push([id, field, value])
              return Promise.resolve(true)
            },
          }
        },
      }
      client.apply(ctx)
      const registrations = ctx.slots.state.registrations
      const settings = registrations.find((entry) => entry.definition.name === 'settings.section').definition.inject()
      assert.equal(settings.getDockEnabled(), true)
      assert.equal(settings.getShellEnabled(), true)
      assert.equal(env.frame.getAttribute('data-dsh-dock-position'), 'bottom')

      // Dock off: all DOM markers, the handle and the heartbeat go away at once.
      settings.onToggle('dockEnabled', false)
      assert.equal(settings.getDockEnabled(), false)
      assert.equal(env.frame.hasAttribute('data-dsh-dock-position'), false)
      assert.equal(env.frame.style.getPropertyValue('--dsh-dock-height'), '')
      assert.equal(env.center.hasAttribute('data-dsh-dock-center-col'), false)
      assert.equal(env.column.children.length, 0)
      assert.equal(env.clock.intervals.size, 0)
      assert.equal(JSON.parse(env.storage.getItem(key)).dockEnabled, false)
      // Saved layout survives the switch, so turning it back on restores it.
      assert.equal(JSON.parse(env.storage.getItem(key)).position, 'bottom')
      assert.equal(JSON.parse(env.storage.getItem(key)).height, 420)

      // Dock on again: the same controller boots back into the saved bottom dock.
      settings.onToggle('dockEnabled', true)
      assert.equal(env.frame.getAttribute('data-dsh-dock-position'), 'bottom')
      assert.equal(env.frame.style.getPropertyValue('--dsh-dock-height'), '420px')
      assert.equal(env.column.children.length, 1)
      assert.equal(env.clock.intervals.size, 1)

      // Terminal auto-detection switch: persisted locally and mirrored to the
      // Host Config under its own field (never mixed with the link switch).
      const pendingOff = settings.onToggle('shellEnabled', false)
      // The Host write is pending: neither the switch nor the local pref has
      // flipped yet.
      assert.equal(settings.getHostSync('shellEnabled').phase, 'pending')
      assert.equal(settings.getShellEnabled(), true)
      assert.equal(JSON.parse(env.storage.getItem(key)).shellEnabled ?? true, true)
      assert.equal(await pendingOff, true)
      assert.equal(settings.getShellEnabled(), false)
      assert.equal(JSON.parse(env.storage.getItem(key)).shellEnabled, false)
      assert.equal(settings.getHostSync('shellEnabled').phase, 'ready')
      assert.deepEqual(writes, [['workbench-plus', 'shellEnabled', false]])
      assert.equal(await settings.onToggle('shellEnabled', true), true)
      assert.equal(settings.getShellEnabled(), true)
      assert.deepEqual(writes, [
        ['workbench-plus', 'shellEnabled', false],
        ['workbench-plus', 'shellEnabled', true],
      ])

      runCleanups(ctx.effects)
      assert.equal(env.clock.intervals.size, 0)
      assert.equal(env.frame.hasAttribute('data-dsh-dock-position'), false)
    })
  })

  describe('Host-backed settings writes', () => {
    const KEY = 'dsh.workbench-plus.v1'

    it('waits for Host acceptance before moving the switch, prefs, or either feature half', async () => {
      const pendingWrites = []
      const form = createConfigFormStub({
        set(field, value, api) {
          return new Promise((resolve) => {
            pendingWrites.push({ field, value, api, resolve })
          })
        },
      })
      const harness = createHostSettingsHarness({ form })
      await withFakeGlobals({ localStorage: harness.storage }, async () => {
        client.apply(harness.ctx)
        const settings = settingsInjectOf(harness.ctx)
        assert.equal(settings.getHostSync('shellEnabled').phase, 'ready')
        assert.equal(settings.getHostSync('linkEnabled').phase, 'ready')

        const shellWrite = settings.onToggle('shellEnabled', false)
        assert.equal(settings.getHostSync('shellEnabled').phase, 'pending')
        assert.equal(settings.getShellEnabled(), true)
        assert.equal(JSON.parse(harness.storage.getItem(KEY)).shellEnabled, undefined)
        assert.deepEqual(pendingWrites.map((entry) => [entry.field, entry.value]), [['shellEnabled', false]])
        // A second click while the first write is in flight cannot queue another write.
        assert.equal(await settings.onToggle('shellEnabled', true), false)
        assert.equal(form.writes.length, 1)

        const queuedShell = pendingWrites.shift()
        queuedShell.api.updateValue(queuedShell.field, queuedShell.value)
        queuedShell.resolve(true)
        assert.equal(await shellWrite, true)
        assert.equal(settings.getHostSync('shellEnabled').phase, 'ready')
        assert.equal(settings.getShellEnabled(), false)
        assert.equal(JSON.parse(harness.storage.getItem(KEY)).shellEnabled, false)
        assert.deepEqual(form.writes, [['shellEnabled', false]])

        const linkWrite = settings.onOpenMode('enabled', false)
        assert.equal(settings.getHostSync('linkEnabled').phase, 'pending')
        assert.equal(settings.getOpenMode().enabled, true)
        assert.equal(JSON.parse(harness.storage.getItem(KEY)).openMode.enabled, true)

        const queuedLink = pendingWrites.shift()
        queuedLink.api.updateValue(queuedLink.field, queuedLink.value)
        queuedLink.resolve(true)
        assert.equal(await linkWrite, true)
        assert.equal(settings.getHostSync('linkEnabled').phase, 'ready')
        assert.equal(settings.getOpenMode().enabled, false)
        assert.equal(JSON.parse(harness.storage.getItem(KEY)).openMode.enabled, false)
        assert.deepEqual(form.writes, [['shellEnabled', false], ['linkEnabled', false]])
      })
    })

    it('keeps the previous value on a Host refusal and lets the same toggle retry', async () => {
      let refuse = true
      const form = createConfigFormStub({
        set(field, value, api) {
          if (refuse) {
            refuse = false
            return Promise.resolve(false)
          }
          api.updateValue(field, value)
          return Promise.resolve(true)
        },
      })
      const harness = createHostSettingsHarness({ form })
      await withFakeGlobals({ localStorage: harness.storage }, async () => {
        client.apply(harness.ctx)
        const settings = settingsInjectOf(harness.ctx)

        assert.equal(await settings.onToggle('shellEnabled', false), false)
        assert.deepEqual(settings.getHostSync('shellEnabled'), { phase: 'failed', error: 'refused' })
        // Neither half moved: the browser still thinks it is on and the stored
        // pref is untouched, which also keeps the switch in its old position.
        assert.equal(settings.getShellEnabled(), true)
        assert.equal(JSON.parse(harness.storage.getItem(KEY)).shellEnabled ?? true, true)

        assert.equal(await settings.onToggle('shellEnabled', false), true)
        assert.deepEqual(settings.getHostSync('shellEnabled'), { phase: 'ready', error: null })
        assert.equal(settings.getShellEnabled(), false)
        assert.equal(JSON.parse(harness.storage.getItem(KEY)).shellEnabled, false)
        assert.deepEqual(form.writes, [['shellEnabled', false], ['shellEnabled', false]])
      })
    })

    it('reports a rejected transport without changing local state or leaking an unhandled rejection', async () => {
      const form = createConfigFormStub({
        set() {
          return Promise.reject(new Error('host disconnected'))
        },
      })
      const harness = createHostSettingsHarness({ form })
      await withFakeGlobals({ localStorage: harness.storage }, async () => {
        client.apply(harness.ctx)
        const settings = settingsInjectOf(harness.ctx)

        assert.equal(await settings.onToggle('shellEnabled', false), false)
        assert.deepEqual(settings.getHostSync('shellEnabled'), { phase: 'failed', error: 'transport' })
        assert.equal(settings.getShellEnabled(), true)
        assert.equal(JSON.parse(harness.storage.getItem(KEY)).shellEnabled, undefined)
      })
    })

    it('clears a stale refusal when a later Host snapshot reaches the requested value', async () => {
      const form = createConfigFormStub({
        set() {
          return Promise.resolve(false)
        },
      })
      const harness = createHostSettingsHarness({ form })
      await withFakeGlobals({ localStorage: harness.storage }, async () => {
        client.apply(harness.ctx)
        const settings = settingsInjectOf(harness.ctx)

        assert.equal(await settings.onToggle('shellEnabled', false), false)
        assert.deepEqual(settings.getHostSync('shellEnabled'), { phase: 'failed', error: 'refused' })
        // The Host later converges to the requested value from elsewhere; the
        // snapshot is authoritative and the old error must not sit beside a
        // switch that now shows the requested state.
        form.updateValue('shellEnabled', false)
        assert.deepEqual(settings.getHostSync('shellEnabled'), { phase: 'ready', error: null })
        assert.equal(settings.getShellEnabled(), false)
      })
    })

    it('accepts a skipped write when the Host already holds the requested value', async () => {
      const form = createConfigFormStub({
        set(field, value, api) {
          api.updateValue(field, value)
          // ConfigForm.set can answer false for a skipped write. The snapshot
          // now already matches what was asked, so this is not a failure.
          return Promise.resolve(false)
        },
      })
      const harness = createHostSettingsHarness({ form })
      await withFakeGlobals({ localStorage: harness.storage }, async () => {
        client.apply(harness.ctx)
        const settings = settingsInjectOf(harness.ctx)

        assert.equal(await settings.onToggle('shellEnabled', false), true)
        assert.deepEqual(settings.getHostSync('shellEnabled'), { phase: 'ready', error: null })
        assert.equal(settings.getShellEnabled(), false)
      })
    })

    it('mirrors Host snapshots into local prefs and follows later Host changes', async () => {
      const form = createConfigFormStub({ status: 'loading' })
      const harness = createHostSettingsHarness({ form })
      await withFakeGlobals({ localStorage: harness.storage }, async () => {
        client.apply(harness.ctx)
        const settings = settingsInjectOf(harness.ctx)
        assert.equal(settings.getHostSync('shellEnabled').phase, 'loading')
        assert.equal(settings.getHostSync('linkEnabled').phase, 'loading')
        assert.equal(settings.getShellEnabled(), true)
        assert.equal(settings.getOpenMode().enabled, true)
        assert.equal(form.writes.length, 0)

        form.update({
          status: 'ready',
          writable: true,
          value: { linkEnabled: false, shellEnabled: false },
        })
        assert.equal(settings.getHostSync('shellEnabled').phase, 'ready')
        assert.equal(settings.getHostSync('linkEnabled').phase, 'ready')
        assert.equal(settings.getShellEnabled(), false)
        assert.equal(settings.getOpenMode().enabled, false)
        assert.equal(JSON.parse(harness.storage.getItem(KEY)).shellEnabled, false)
        assert.equal(JSON.parse(harness.storage.getItem(KEY)).openMode.enabled, false)

        form.update({ value: { linkEnabled: true, shellEnabled: true } })
        assert.equal(settings.getShellEnabled(), true)
        assert.equal(settings.getOpenMode().enabled, true)

        runCleanups(harness.ctx.effects)
        assert.equal(form.listeners.size, 0, 'unload unsubscribes from the Host snapshot')
        form.update({ value: { linkEnabled: false, shellEnabled: false } })
        assert.equal(settings.getShellEnabled(), true, 'a stopped subscription no longer writes prefs')
        assert.equal(settings.getOpenMode().enabled, true)
      })
    })

    it('does not offer a write when the Host form is read-only or unavailable', async () => {
      const readOnly = createConfigFormStub({ writable: false })
      const readOnlyHarness = createHostSettingsHarness({ form: readOnly })
      await withFakeGlobals({ localStorage: readOnlyHarness.storage }, async () => {
        client.apply(readOnlyHarness.ctx)
        const settings = settingsInjectOf(readOnlyHarness.ctx)
        assert.deepEqual(settings.getHostSync('shellEnabled'), { phase: 'readonly', error: null })
        assert.equal(await settings.onToggle('shellEnabled', false), false)
        assert.equal(readOnly.writes.length, 0)
        assert.equal(settings.getShellEnabled(), true)
        runCleanups(readOnlyHarness.ctx.effects)
      })

      const unavailable = createConfigFormStub({ status: 'unavailable' })
      const unavailableHarness = createHostSettingsHarness({ form: unavailable })
      await withFakeGlobals({ localStorage: unavailableHarness.storage }, async () => {
        client.apply(unavailableHarness.ctx)
        const settings = settingsInjectOf(unavailableHarness.ctx)
        assert.deepEqual(settings.getHostSync('shellEnabled'), { phase: 'unavailable', error: null })
        assert.equal(await settings.onToggle('shellEnabled', false), false)
        assert.equal(unavailable.writes.length, 0)
        assert.equal(settings.getShellEnabled(), true)
        runCleanups(unavailableHarness.ctx.effects)
      })
    })
  })

  it('boots without a dock when the saved switch is off, then restores it when switched on', () => {
    const env = createDockEnvironment({ prefs: { position: 'bottom', height: 420, dockEnabled: false } })
    withFakeGlobals(env.globals, () => {
      const ctx = createClientCtx()
      client.apply(ctx)
      // Nothing of the dock is applied; in particular no heartbeat is running.
      assert.equal(env.frame.hasAttribute('data-dsh-dock-position'), false)
      assert.equal(env.column.children.length, 0)
      assert.equal(env.clock.intervals.size, 0)
      assert.equal(env.MutationObserver.instances.length, 0)
      const settings = ctx.slots.state.registrations.find((entry) => entry.definition.name === 'settings.section').definition.inject()
      assert.equal(settings.getDockEnabled(), false)
      settings.onToggle('dockEnabled', true)
      assert.equal(env.frame.getAttribute('data-dsh-dock-position'), 'bottom')
      assert.equal(env.frame.style.getPropertyValue('--dsh-dock-height'), '420px')
      assert.equal(env.clock.intervals.size, 1)
    })
  })

  it('resizes from the handle, persists the height and resets on double click or Enter', () => {
    const env = createDockEnvironment({ prefs: { position: 'bottom', height: 420 } })

    withFakeGlobals(env.globals, () => {
      const ctx = createClientCtx()
      client.apply(ctx)

      const handle = env.column.children.find((child) => child.hasAttribute('data-dsh-dock-handle'))
      assert.ok(handle !== undefined)
      const preventDefault = () => {}

      // A left-button pointerdown starts a drag from the current dock height.
      handle.dispatch('pointerdown', { button: 0, pointerId: 1, clientY: 500, preventDefault })
      assert.equal(env.frame.hasAttribute('data-dsh-dock-dragging'), true)

      // Pointer moves are coalesced into one animation frame.
      handle.dispatch('pointermove', { pointerId: 1, clientY: 400 })
      assert.equal(env.raf.pending.size, 1)
      env.raf.flush()
      assert.equal(
        env.frame.style.getPropertyValue('--dsh-dock-height'),
        '600px',
      )
      assert.equal(handle.getAttribute('aria-valuenow'), '600')

      // Lifting the pointer commits and persists the clamped height.
      handle.dispatch('pointerup', { pointerId: 1 })
      assert.equal(env.frame.hasAttribute('data-dsh-dock-dragging'), false)
      assert.equal(JSON.parse(env.storage.getItem('dsh.workbench-plus.v1')).height, 600)

      // Keyboard resizing steps from the current column height.
      handle.dispatch('keydown', { key: 'ArrowDown', preventDefault })
      assert.equal(
        env.frame.style.getPropertyValue('--dsh-dock-height'),
        '484px',
      )
      assert.equal(JSON.parse(env.storage.getItem('dsh.workbench-plus.v1')).height, 484)
      handle.dispatch('keydown', { key: 'ArrowUp', shiftKey: true, preventDefault })
      assert.equal(
        env.frame.style.getPropertyValue('--dsh-dock-height'),
        '564px',
      )
      assert.equal(handle.getAttribute('aria-valuenow'), '564')

      // Enter is the keyboard equivalent of the double-click reset.
      handle.dispatch('keydown', { key: 'Enter', preventDefault })
      assert.equal(
        env.frame.style.getPropertyValue('--dsh-dock-height'),
        '378px',
      )
      assert.equal(JSON.parse(env.storage.getItem('dsh.workbench-plus.v1')).height, 378)
      assert.equal(handle.getAttribute('aria-valuenow'), '378')

      // Another keyboard step (the fake column still measures 500px, so the
      // step is 500 - 16 = 484), then double click restores the default.
      handle.dispatch('keydown', { key: 'ArrowDown', preventDefault })
      assert.equal(
        env.frame.style.getPropertyValue('--dsh-dock-height'),
        '484px',
      )
      handle.dispatch('dblclick', { preventDefault })
      assert.equal(
        env.frame.style.getPropertyValue('--dsh-dock-height'),
        '378px',
      )
      assert.equal(JSON.parse(env.storage.getItem('dsh.workbench-plus.v1')).height, 378)

      // A non-primary button never starts a drag.
      handle.dispatch('pointerdown', { button: 2, pointerId: 7, clientY: 300, preventDefault })
      assert.equal(env.frame.hasAttribute('data-dsh-dock-dragging'), false)

      const dockEffect = findEffect(ctx, 'workbench-plus: dock')
      assert.doesNotThrow(() => dockEffect.cleanup())
      assert.equal(env.clock.intervals.size, 0)
    })
  })

  it('tolerates a DOM without a frame, head or body', () => {
    const documentElement = createFakeElement('html')
    const clock = createFakeClock()
    const document = {
      head: null,
      body: null,
      documentElement,
      createElement(tagName) {
        return createFakeElement(tagName)
      },
      querySelector() {
        return null
      },
      querySelectorAll() {
        return []
      },
    }
    const window = createFakeWindow(0)
    const globals = {
      document,
      window,
      localStorage: createFakeStorage(),
      setInterval: clock.setInterval,
      clearInterval: clock.clearInterval,
      requestAnimationFrame: () => 0,
      cancelAnimationFrame: () => {},
    }

    withFakeGlobals(globals, () => {
      const ctx = createClientCtx()
      assert.doesNotThrow(() => client.apply(ctx))
      assert.equal(clock.intervals.size, 1)
      assert.equal(documentElement.style.getPropertyValue('--dsh-dock-height'), '')

      const dockEffect = findEffect(ctx, 'workbench-plus: dock')
      assert.ok(dockEffect !== undefined)
      assert.doesNotThrow(() => dockEffect.cleanup())
      assert.equal(clock.intervals.size, 0)
    })
  })

  it('writes dock variables on the frame and skips width tracking on the right', () => {
    const env = createDockEnvironment({ prefs: { position: 'right', height: 420 } })
    let widthWrites = 0
    const setProperty = env.frame.style.setProperty.bind(env.frame.style)
    env.frame.style.setProperty = (name, value) => {
      if (name === '--dsh-dock-sidebar-width') widthWrites += 1
      setProperty(name, value)
    }

    withFakeGlobals(env.globals, () => {
      const ctx = createClientCtx()
      assert.doesNotThrow(() => client.apply(ctx))

      // Frame-scoped variables keep :root out of every drag frame.
      assert.equal(env.frame.hasAttribute('data-dsh-dock-position'), false)
      assert.equal(env.frame.style.getPropertyValue('--dsh-dock-height'), '420px')
      assert.equal(env.document.documentElement.style.getPropertyValue('--dsh-dock-height'), '')

      // A first-party width drag updates the inline grid style; on the right the
      // plugin must not publish a width variable (nothing reads it in that mode).
      env.frame.style.gridTemplateColumns = '260px minmax(0px, 1fr) minmax(0px, 630px)'
      env.MutationObserver.instances[0].callback()
      env.raf.flush()
      assert.equal(widthWrites, 0)
      assert.equal(env.frame.style.getPropertyValue('--dsh-dock-sidebar-width'), '')
      assert.equal(env.document.documentElement.style.getPropertyValue('--dsh-dock-sidebar-width'), '')
    })
  })

  it('does not read layout on every pointermove while resizing the dock', () => {
    const env = createDockEnvironment({ prefs: { position: 'bottom', height: 420 } })

    withFakeGlobals(env.globals, () => {
      const ctx = createClientCtx()
      assert.doesNotThrow(() => client.apply(ctx))

      const handle = env.column.children.find((child) => child.hasAttribute('data-dsh-dock-handle'))
      assert.ok(handle !== undefined)

      let columnReads = 0
      const getRect = env.column.getBoundingClientRect.bind(env.column)
      env.column.getBoundingClientRect = () => {
        columnReads += 1
        return getRect()
      }

      handle.dispatch('pointerdown', { button: 0, pointerId: 1, clientY: 500, preventDefault: () => {} })
      const readsAfterDown = columnReads
      assert.ok(readsAfterDown >= 1)

      // Raw pointer moves only record the coordinate; clamping runs in the frame
      // and uses the height captured at pointerdown, so no layout is forced here.
      handle.dispatch('pointermove', { pointerId: 1, clientY: 480 })
      handle.dispatch('pointermove', { pointerId: 1, clientY: 460 })
      assert.equal(columnReads, readsAfterDown)
      env.raf.flush()
      assert.equal(columnReads, readsAfterDown)
      // The fake column starts 500px tall; moving up 40px grows the dock to 540px.
      assert.equal(env.frame.style.getPropertyValue('--dsh-dock-height'), '540px')

      handle.dispatch('pointerup', { pointerId: 1 })
      assert.equal(JSON.parse(env.storage.getItem('dsh.workbench-plus.v1')).height, 540)
    })
  })

  it('does not create the dock controller without a document', () => {
    const ctx = createClientCtx()

    assert.doesNotThrow(() => client.apply(ctx))

    assert.deepEqual(ctx.effects.map((entry) => entry.label), BASE_EFFECT_LABELS)
  })

  it('installs the stylesheet even when docking never starts', () => {
    // Regression: the sheet used to be installed from inside the dock
    // controller, so a document without `window` (docking skipped) left the bar
    // rendering with no rules at all. The bar must not depend on docking.
    const document = createFakeDocument()
    const clock = createFakeClock()
    // The module sets a global `window` at import time; the dock gate is
    // `document && window`, so window has to go away for docking to be skipped.
    const savedWindow = globalThis.window
    withFakeGlobals({ document, setInterval: clock.setInterval, clearInterval: clock.clearInterval }, () => {
      delete globalThis.window
      try {
        const ctx = createClientCtx()
        assert.doesNotThrow(() => client.apply(ctx))

        const styleTags = document.head.children.filter(
          (child) => child.getAttribute('data-plugin-css') === 'dsh-workbench-plus/dock.css',
        )
        assert.equal(styleTags.length, 1, 'the plugin stylesheet must be present')
        // It carries the bar rules, not just the dock rules.
        assert.match(styleTags[0].textContent, /\.wbp-bar \{/u)
        assert.match(styleTags[0].textContent, /data-style="filled"/u)
        // Docking was skipped, so no dock effect was registered…
        assert.equal(ctx.effects.some((entry) => entry.label === 'workbench-plus: dock'), false)
        // …but the styles effect was.
        assert.equal(ctx.effects.some((entry) => entry.label === 'workbench-plus: styles'), true)
        runCleanups(ctx.effects)
      } finally {
        globalThis.window = savedWindow
      }
    })
  })

  it('removes its stylesheet on unload without touching docking', () => {
    const document = createFakeDocument()
    const clock = createFakeClock()
    withFakeGlobals({ document, setInterval: clock.setInterval, clearInterval: clock.clearInterval }, () => {
      const ctx = createClientCtx()
      client.apply(ctx)

      const styleEffect = ctx.effects.find((entry) => entry.label === 'workbench-plus: styles')
      assert.ok(styleEffect !== undefined, 'styles effect missing')
      assert.equal(typeof styleEffect.cleanup, 'function')

      styleEffect.cleanup()
      const remaining = document.head.children.filter(
        (child) => child.getAttribute('data-plugin-css') === 'dsh-workbench-plus/dock.css',
      )
      assert.equal(remaining.length, 0, 'unload must remove the stylesheet')
      runCleanups(ctx.effects)
    })
  })
})

// == Dock side top-strip control ==========================================

describe('Dock side top-strip control', () => {
  const rootOf = (strip) => strip.children.find(
    (child) => child.getAttribute(internals.DOCK_SIDE_ROOT_ATTRIBUTE) !== null,
  )
  const buttonOf = (root, position) => root.children.find(
    (child) => child.getAttribute(internals.DOCK_SIDE_POSITION_ATTRIBUTE) === position,
  )

  it('inserts a two-state radiogroup immediately left of the split control', () => {
    const env = createDockSideEnvironment({ prefs: { position: 'right', height: 420 } })

    withFakeGlobals(env.globals, () => {
      const ctx = createClientCtx()
      assert.doesNotThrow(() => client.apply(ctx))

      const { strip, split, chrome } = env.strips[0]
      const root = rootOf(strip)
      assert.ok(root !== undefined, 'the control is present in the top strip')
      assert.equal(root.parentElement, strip)
      assert.equal(root.getAttribute('role'), 'radiogroup')
      assert.equal(root.getAttribute('aria-label'), internals.en.dockSideLabel)
      assert.equal(strip.children.indexOf(root), strip.children.indexOf(split) - 1)
      assert.equal(strip.children.indexOf(root), strip.children.indexOf(chrome) - 2)

      const right = buttonOf(root, 'right')
      const bottom = buttonOf(root, 'bottom')
      assert.equal(root.children.length, 2)
      assert.equal(right.getAttribute('role'), 'radio')
      assert.equal(bottom.getAttribute('role'), 'radio')
      assert.equal(right.getAttribute('aria-checked'), 'true')
      assert.equal(right.getAttribute('tabindex'), '0')
      assert.equal(right.getAttribute('aria-label'), internals.en.dockSideRight)
      assert.equal(right.getAttribute(internals.DOCK_SIDE_TIP_ATTRIBUTE), internals.en.dockSideRight)
      assert.equal(bottom.getAttribute('aria-checked'), 'false')
      assert.equal(bottom.getAttribute('tabindex'), '-1')
      assert.equal(bottom.getAttribute('aria-label'), internals.en.dockSideBottom)
      assert.equal(bottom.getAttribute(internals.DOCK_SIDE_TIP_ATTRIBUTE), internals.en.dockSideBottom)

      // Both buttons carry a real 16px SVG glyph; the right glyph is the one
      // whose tinted column is the last shape, and the bottom glyph the band.
      assert.equal(right.children.length, 1)
      const rightGlyph = right.children[0]
      assert.equal(rightGlyph.tagName, 'SVG')
      assert.equal(rightGlyph.getAttribute('viewBox'), '0 0 20 18')
      assert.equal(rightGlyph.getAttribute('aria-hidden'), 'true')
      assert.equal(rightGlyph.children.length, 3)
      assert.match(rightGlyph.children[1].getAttribute('d'), /^M11\.9 1\.8H15\.8/u)
      assert.match(bottom.children[0].children[1].getAttribute('d'), /^M1\.8 11\.5H18\.2/u)
      assert.equal(rightGlyph.children.every((node) => {
        const fill = node.getAttribute('fill')
        const stroke = node.getAttribute('stroke')
        return (fill === null || fill === 'none' || fill === 'currentColor')
          && (stroke === null || stroke === 'currentColor')
      }), true)

      // The rightbar-column observer exists for live strip changes and the
      // heartbeat re-entry is idempotent: the group is never duplicated.
      assert.ok(env.MutationObserver.instances.some(
        (instance) => instance.observeCalls.some(
          (call) => call.target === env.column && call.options.childList === true && call.options.subtree === true,
        ),
      ))
      assert.doesNotThrow(() => env.clock.tickAll())
      assert.equal(strip.children.filter((child) => child === root || child.getAttribute(internals.DOCK_SIDE_ROOT_ATTRIBUTE) !== null).length, 1)

      runCleanups(ctx.effects)
      assert.equal(strip.children.includes(root), false, 'dispose removes the injected control')
    })
  })

  it('click chooses and persists a side on its own', () => {
    const env = createDockSideEnvironment({ prefs: { position: 'right', height: 420 } })
    const storageKey = 'dsh.workbench-plus.v1'

    withFakeGlobals(env.globals, () => {
      const ctx = createClientCtx()
      client.apply(ctx)
      const root = rootOf(env.strips[0].strip)
      const bottom = buttonOf(root, 'bottom')
      const right = buttonOf(root, 'right')
      let stopped = 0

      bottom.dispatch('click', { stopPropagation: () => { stopped += 1 } })
      assert.equal(stopped, 1)
      assert.equal(env.frame.getAttribute('data-dsh-dock-position'), 'bottom')
      assert.equal(JSON.parse(env.storage.getItem(storageKey)).position, 'bottom')
      assert.equal(bottom.getAttribute('aria-checked'), 'true')
      assert.equal(bottom.getAttribute('tabindex'), '0')
      assert.equal(right.getAttribute('aria-checked'), 'false')
      assert.equal(right.getAttribute('tabindex'), '-1')

      right.dispatch('click', {})
      assert.equal(env.frame.hasAttribute('data-dsh-dock-position'), false)
      assert.equal(JSON.parse(env.storage.getItem(storageKey)).position, 'right')
      assert.equal(right.getAttribute('aria-checked'), 'true')

      runCleanups(ctx.effects)
    })
  })

  it('moves the selected tab stop and focus with arrow keys', () => {
    const env = createDockSideEnvironment({ prefs: { position: 'bottom', height: 420 } })

    withFakeGlobals(env.globals, () => {
      const ctx = createClientCtx()
      client.apply(ctx)
      const root = rootOf(env.strips[0].strip)
      const right = buttonOf(root, 'right')
      const bottom = buttonOf(root, 'bottom')
      let focused = null
      right.focus = () => { focused = 'right' }
      bottom.focus = () => { focused = 'bottom' }
      let prevented = 0

      root.dispatch('keydown', { key: 'ArrowLeft', preventDefault: () => { prevented += 1 } })
      assert.equal(prevented, 1)
      assert.equal(env.frame.hasAttribute('data-dsh-dock-position'), false)
      assert.equal(right.getAttribute('aria-checked'), 'true')
      assert.equal(bottom.getAttribute('aria-checked'), 'false')
      assert.equal(right.getAttribute('tabindex'), '0')
      assert.equal(bottom.getAttribute('tabindex'), '-1')
      assert.equal(focused, 'right')

      root.dispatch('keydown', { key: 'ArrowDown', preventDefault: () => { prevented += 1 } })
      assert.equal(prevented, 2)
      assert.equal(env.frame.getAttribute('data-dsh-dock-position'), 'bottom')
      assert.equal(bottom.getAttribute('aria-checked'), 'true')
      assert.equal(focused, 'bottom')

      // Other keys stay with the host's shortcuts.
      root.dispatch('keydown', { key: 'Enter', preventDefault: () => { prevented += 1 } })
      assert.equal(prevented, 2)
      assert.equal(env.frame.getAttribute('data-dsh-dock-position'), 'bottom')

      runCleanups(ctx.effects)
    })
  })

  it('disappears with the docking master switch and returns with the saved state', () => {
    const env = createDockSideEnvironment({ prefs: { position: 'bottom', height: 420 } })

    withFakeGlobals(env.globals, () => {
      const ctx = createClientCtx()
      client.apply(ctx)
      const strip = env.strips[0].strip
      assert.ok(rootOf(strip) !== undefined)
      const settings = ctx.slots.state.registrations.find(
        (entry) => entry.definition.name === 'settings.section',
      ).definition.inject()

      settings.onToggle('dockEnabled', false)
      assert.equal(rootOf(strip), undefined)
      assert.equal(env.frame.hasAttribute('data-dsh-dock-position'), false)
      assert.equal(env.clock.intervals.size, 0)

      settings.onToggle('dockEnabled', true)
      const restarted = rootOf(strip)
      assert.ok(restarted !== undefined)
      assert.equal(buttonOf(restarted, 'bottom').getAttribute('aria-checked'), 'true')
      assert.equal(buttonOf(restarted, 'right').getAttribute('aria-checked'), 'false')
      assert.equal(buttonOf(restarted, 'bottom').getAttribute('tabindex'), '0')
      assert.equal(buttonOf(restarted, 'right').getAttribute('tabindex'), '-1')
      assert.equal(env.frame.getAttribute('data-dsh-dock-position'), 'bottom')

      runCleanups(ctx.effects)
      assert.equal(rootOf(strip), undefined)
    })
  })

  it('reacts to a strip arriving later and removes its control when the pane moves chrome away', () => {
    const env = createDockEnvironment({ prefs: { position: 'right', height: 420 } })

    withFakeGlobals(env.globals, () => {
      const ctx = createClientCtx()
      client.apply(ctx)
      const columnObserver = env.MutationObserver.instances.find(
        (instance) => instance.observeCalls.some((call) => call.target === env.column),
      )
      assert.ok(columnObserver !== undefined)
      assert.equal(env.document.nodes.dockSideChromes, undefined)

      const added = attachDockSideStrip(env)
      columnObserver.callback()
      assert.equal(env.raf.pending.size, 1, 'strip mutations coalesce into one frame')
      env.raf.flush()
      let root = rootOf(added.strip)
      assert.ok(root !== undefined)
      assert.equal(buttonOf(root, 'right').getAttribute('aria-checked'), 'true')

      // A split or pane move removes chrome from this strip: the injected
      // control must go with it, not linger on the wrong pane.
      added.strip.removeChild(added.chrome)
      env.document.nodes.dockSideChromes.length = 0
      columnObserver.callback()
      env.raf.flush()
      assert.equal(added.strip.children.includes(root), false)
      assert.equal(root.isConnected, false)

      // Re-adding chrome after a pane layout change brings the control back.
      const chrome = createFakeElement('div')
      chrome.setAttribute('data-dockkit-strip-chrome', '')
      added.strip.appendChild(chrome)
      env.document.nodes.dockSideChromes.push(chrome)
      columnObserver.callback()
      env.raf.flush()
      root = rootOf(added.strip)
      assert.ok(root !== undefined)
      assert.equal(added.strip.children.indexOf(root), added.strip.children.indexOf(added.split) - 1)

      runCleanups(ctx.effects)
      assert.equal(rootOf(added.strip), undefined)
    })
  })

  it('controls every retained session strip and keeps them all in sync', () => {
    const env = createDockSideEnvironment({ strips: 2, prefs: { position: 'right', height: 420 } })

    withFakeGlobals(env.globals, () => {
      const ctx = createClientCtx()
      client.apply(ctx)
      const roots = env.strips.map(({ strip }) => rootOf(strip))
      assert.equal(roots.every((root) => root !== undefined), true)
      assert.equal(roots[0] === roots[1], false)
      buttonOf(roots[0], 'bottom').dispatch('click', {})
      for (const root of roots) {
        assert.equal(buttonOf(root, 'bottom').getAttribute('aria-checked'), 'true')
        assert.equal(buttonOf(root, 'right').getAttribute('aria-checked'), 'false')
      }
      env.clock.tickAll()
      assert.equal(env.strips.reduce((count, { strip }) => count + strip.children.filter(
        (child) => child.getAttribute(internals.DOCK_SIDE_ROOT_ATTRIBUTE) !== null,
      ).length, 0), 2)
      assert.equal(env.frame.getAttribute('data-dsh-dock-position'), 'bottom')
      runCleanups(ctx.effects)
    })
  })

  it('fails open when the private strip query is unavailable or throws', () => {
    const env = createDockSideEnvironment({ prefs: { position: 'bottom', height: 420 } })
    env.document.querySelectorAll = () => {
      throw new Error('private DOM changed')
    }

    withFakeGlobals(env.globals, () => {
      const ctx = createClientCtx()
      assert.doesNotThrow(() => client.apply(ctx))
      // Docking and the rest of the plugin keep working without the control.
      assert.equal(env.frame.getAttribute('data-dsh-dock-position'), 'bottom')
      assert.equal(env.clock.intervals.size, 1)
      // The positions still switch through the Dock side control callbacks when
      // the DOM exposes them; stripping the private strip must not break docking.
      const settings = ctx.slots.state.registrations.find(
        (entry) => entry.definition.name === 'settings.section',
      ).definition.inject()
      assert.equal(settings.getDockEnabled(), true)
      settings.onToggle('dockEnabled', false)
      assert.equal(env.frame.hasAttribute('data-dsh-dock-position'), false)
      settings.onToggle('dockEnabled', true)
      assert.equal(env.frame.getAttribute('data-dsh-dock-position'), 'bottom')
      assert.doesNotThrow(() => runCleanups(ctx.effects))
    })
  })
})

// == Sidebar preview routing ==============================================

describe('sidebar preview routing', () => {
  it('reads the extension, ignoring directories and dotted names', () => {
    assert.equal(internals.extensionOf('D:\\a\\b.MD'), '.md')
    assert.equal(internals.extensionOf('/home/x/notes.TXT'), '.txt')
    assert.equal(internals.extensionOf('D:\\a\\.gitignore'), '', 'a leading dot is a name, not an extension')
    assert.equal(internals.extensionOf('D:\\a\\noext'), '')
    assert.equal(internals.extensionOf(''), '')
    assert.equal(internals.extensionOf(undefined), '')
  })

  it('routes previewable formats to the sidebar', () => {
    for (const path of ['a.md', 'a.markdown', 'a.txt', 'a.json', 'a.yaml', 'a.ts', 'a.py', 'a.html', 'a.png', 'a.pdf']) {
      assert.equal(internals.shouldPreviewInSidebar('D:\\w\\' + path, true), true, path + ' should preview')
    }
  })

  it('keeps formats the preview cannot render on the OS', () => {
    for (const path of ['a.docx', 'a.xlsx', 'a.pptx', 'a.zip', 'a.exe', 'a.msi', 'a.mp4']) {
      assert.equal(internals.shouldPreviewInSidebar('D:\\w\\' + path, true), false, path + ' should go to the OS')
    }
  })

  it('sends unknown extensions to the OS rather than to an empty viewer', () => {
    // Fail-open in the direction that keeps the click meaningful: an unknown
    // format would otherwise open a tab that renders nothing.
    assert.equal(internals.shouldPreviewInSidebar('D:\\w\\a.unknownext', true), false)
    assert.equal(internals.shouldPreviewInSidebar('D:\\w\\noextension', true), false)
  })

  it('never previews when the service did not resolve', () => {
    assert.equal(internals.shouldPreviewInSidebar('D:\\w\\a.md', false), false)
    assert.equal(internals.shouldPreviewInSidebar('D:\\w\\a.md', undefined), true, 'undefined means "unknown", not "absent"')
  })

  it('builds the session-scoped resource address', () => {
    assert.equal(
      internals.fileResourceAddress('s1', 'D:\\w\\a.md'),
      'dsh-resource://file/session/s1/D:/w/a.md',
    )
    // A name with a space and a hash must survive the round trip.
    assert.equal(
      internals.fileResourceAddress('s1', 'D:\\w\\a b#c.md'),
      'dsh-resource://file/session/s1/D:/w/a%20b%23c.md',
    )
  })

  it('refuses to build an address without a session or a path', () => {
    assert.equal(internals.fileResourceAddress(null, 'D:\\a.md'), null)
    assert.equal(internals.fileResourceAddress('', 'D:\\a.md'), null)
    assert.equal(internals.fileResourceAddress('s1', ''), null)
    assert.equal(internals.fileResourceAddress('s1', undefined), null)
  })

  it('resolves the service at click time, because it may not exist at apply time', () => {
    // sidebarRight is provided by a package loaded as a ui-chat dependency, so
    // it can appear after this plugin's apply. The opener must therefore look it
    // up per click rather than freezing a null captured during setup.
    const slot = { current: null }
    let provided = null
    internals.installSidebarPreviewOpener({ get() { return provided } }, slot)
    assert.equal(typeof slot.current, 'function', 'the opener stays bound')
    assert.equal(slot.current('s1', 'D:\\a.md'), false, 'no service yet means the OS takes it')

    const seen = []
    provided = { openResource(address) { seen.push(address) } }
    assert.equal(slot.current('s1', 'D:\\a.md'), true, 'a service that arrives later is used')
    assert.deepEqual(seen, ['dsh-resource://file/session/s1/D:/a.md'])
  })

  it('returns false so the caller falls back to the OS when openResource throws', () => {
    // openResource is synchronous and throws when no tab type claims the
    // address or the column is unmounted; that must hand the click to the OS.
    const slot = { current: null }
    internals.installSidebarPreviewOpener({
      get(name) {
        assert.equal(name, 'sidebarRight')
        return { openResource() { throw new Error('no registered tab type') } }
      },
    }, slot)
    assert.equal(typeof slot.current, 'function')
    assert.equal(slot.current('s1', 'D:\\a.md'), false)
  })


  it('explains a refusal through the menu toast instead of failing silently', () => {
    // The user has no console: without this the click looks like "still opens
    // Notepad" whatever the reason was.
    const notices = []
    const menusSlot = { current: { notify(message) { notices.push(message) } } }
    const slot = { current: null }
    internals.installSidebarPreviewOpener({ get() { return null } }, slot, menusSlot)
    assert.equal(slot.current('s1', 'D:\\a.md'), false)
    assert.equal(notices.length, 1)
    assert.match(notices[0], /sidebarRight/u)

    // A service that throws is reported too, not swallowed.
    const notices2 = []
    const menusSlot2 = { current: { notify(message) { notices2.push(message) } } }
    const slot2 = { current: null }
    internals.installSidebarPreviewOpener({
      get() { return { openResource() { throw new Error('no registered tab type claims it') } } },
    }, slot2, menusSlot2)
    assert.equal(slot2.current('s1', 'D:\\a.md'), false)
    assert.equal(notices2.length, 1)
    assert.match(notices2[0], /no registered tab type/u)
  })


  it('passes a line anchor as navigation, not as part of the address', () => {
    // A '#L12' fragment addresses a position inside the file, so the address
    // stays identical and the line rides on the options object. The plain-text
    // and code viewers honour it; the markdown viewer ignores it because
    // formatted output has no source line to scroll to.
    const calls = []
    const slot = { current: null }
    internals.installSidebarPreviewOpener({
      get() { return { openResource(address, options) { calls.push({ address, options }) } } },
    }, slot)

    assert.equal(slot.current('s1', 'D:\\a.md', 12), true)
    assert.deepEqual(calls[0], {
      address: 'dsh-resource://file/session/s1/D:/a.md',
      options: { params: { line: 12 } },
    })

    // Without an anchor the address is the same and no options are sent, so the
    // one file stays one tab.
    assert.equal(slot.current('s1', 'D:\\a.md'), true)
    assert.deepEqual(calls[1], {
      address: 'dsh-resource://file/session/s1/D:/a.md',
      options: undefined,
    })
  })

  it('ignores a malformed line anchor instead of sending it', () => {
    const calls = []
    const slot = { current: null }
    internals.installSidebarPreviewOpener({
      get() { return { openResource(address, options) { calls.push(options) } } },
    }, slot)
    for (const bad of [0, -1, 1.5, Number.NaN, '12', null, undefined]) {
      slot.current('s1', 'D:\\a.md', bad)
    }
    assert.deepEqual(calls, [undefined, undefined, undefined, undefined, undefined, undefined, undefined])
  })

  it('returns true when the sidebar accepts the resource', () => {
    const seen = []
    const slot = { current: null }
    internals.installSidebarPreviewOpener({
      get() { return { openResource(address) { seen.push(address) } } },
    }, slot)
    assert.equal(slot.current('s1', 'D:\\w\\a.md'), true)
    assert.deepEqual(seen, ['dsh-resource://file/session/s1/D:/w/a.md'])
  })
})


// == Open-mode routing ====================================================

describe('open-mode routing', () => {
  const route = (path, patch) => {
    const base = internals.defaultOpenMode()
    const prefs = { ...base, ...(patch ?? {}), types: { ...base.types, ...((patch ?? {}).types ?? {}) } }
    return internals.decideOpenMode(path, prefs, true)
  }

  it('keeps every earlier behaviour when nothing is configured', () => {
    // The smart default has to reproduce the release before this setting
    // existed, or every upgrade silently changes where files open.
    assert.equal(route('D:\\a\\x.md'), 'preview')
    assert.equal(route('D:\\a\\x.txt'), 'preview')
    assert.equal(route('D:\\a\\x.ts'), 'preview')
    assert.equal(route('D:\\a\\x.json'), 'preview')
    assert.equal(route('D:\\a\\x.png'), 'preview')
    assert.equal(route('D:\\a\\x.pdf'), 'preview')
    assert.equal(route('D:\\a\\x.zip'), 'system')
    assert.equal(route('D:\\a\\x.exe'), 'system')
    assert.equal(route('D:\\a\\x.mp4'), 'system')
    assert.equal(route('D:\\a\\x.docx'), 'system')
  })

  it('sends HTML to the OS by default', () => {
    // A local page with a frameset, a relative stylesheet or a script source
    // renders blank in the column; the browser is what the author tested.
    assert.equal(route('D:\\a\\report.html'), 'system')
    assert.equal(route('D:\\a\\report.htm'), 'system')
    assert.equal(route('D:\\a\\report.xhtml'), 'system')
  })

  it('lets a type override the global default in both directions', () => {
    // system on a previewable format
    assert.equal(route('D:\\a\\x.md', { types: { markdown: 'system' } }), 'system')
    // preview on an OS-only format
    assert.equal(route('D:\\a\\x.zip', { types: { archive: 'sidebar' } }), 'preview')
    // and the one that matters: HTML back to the preview
    assert.equal(route('D:\\a\\report.html', { types: { html: 'sidebar' } }), 'preview')
  })

  it('treats auto as follow-the-default', () => {
    assert.equal(route('D:\\a\\x.md', { fallback: 'system' }), 'system')
    assert.equal(route('D:\\a\\x.md', { fallback: 'sidebar' }), 'preview')
    // A type explicitly set to auto is the same as leaving it out.
    assert.equal(route('D:\\a\\x.md', { fallback: 'system', types: { markdown: 'auto' } }), 'system')
  })

  it('applies the global fallback to every format', () => {
    assert.equal(route('D:\\a\\x.exe', { fallback: 'sidebar' }), 'preview')
    assert.equal(route('D:\\a\\x.png', { fallback: 'system' }), 'system')
    assert.equal(route('D:\\a\\report.html', { fallback: 'sidebar' }), 'preview')
  })

  it('never previews when the preview service is gone', () => {
    const base = internals.defaultOpenMode()
    assert.equal(internals.decideOpenMode('D:\\a\\x.md', base, false), 'system')
    assert.equal(internals.decideOpenMode('D:\\a\\x.md', { ...base, fallback: 'sidebar' }, false), 'system')
  })

  it('sends a path with no extension to the OS', () => {
    assert.equal(route('D:\\a\\README'), 'system')
    assert.equal(route('D:\\a\\.gitignore'), 'system')
    assert.equal(route(''), 'system')
  })

  it('ignores extension case', () => {
    assert.equal(route('D:\\a\\X.MD'), 'preview')
    assert.equal(route('D:\\a\\X.HTML'), 'system')
    assert.equal(route('D:\\a\\X.PNG'), 'preview')
  })

  it('maps each group to the extensions it claims', () => {
    const cases = [
      ['markdown', '.md'], ['text', '.txt'], ['html', '.html'], ['image', '.png'],
      ['code', '.py'], ['config', '.yaml'], ['pdf', '.pdf'], ['doc', '.docx'],
      ['sheet', '.xlsx'], ['archive', '.zip'], ['media', '.mp4'], ['exec', '.exe'],
    ]
    for (const [group, ext] of cases) {
      assert.equal(internals.groupOfPath('D:\\a\\x' + ext), group, ext + ' belongs to ' + group)
    }
    // A format no group claims.
    assert.equal(internals.groupOfPath('D:\\a\\x.unknownext'), null)
    assert.equal(internals.groupOfPath('D:\\a\\noext'), null)
  })

  it('keeps csv with spreadsheets rather than plain text', () => {
    // Clicking a data file expects Excel, not a monospace viewer.
    assert.equal(internals.groupOfPath('D:\\a\\x.csv'), 'sheet')
    assert.equal(route('D:\\a\\x.csv'), 'system')
  })

  it('has a group for every extension it claims, with no duplicates', () => {
    const seen = new Map()
    for (const group of internals.OPEN_MODE_GROUPS) {
      for (const ext of group.extensions) {
        assert.equal(seen.has(ext), false, ext + ' is claimed by both ' + seen.get(ext) + ' and ' + group.id)
        seen.set(ext, group.id)
        assert.equal(ext, ext.toLowerCase(), 'extension must be lowercase: ' + ext)
        assert.ok(ext.startsWith('.'), 'extension must keep its dot: ' + ext)
      }
    }
  })

  it('normalizes a stored preference and fills every group', () => {
    const base = internals.defaultOpenMode()
    assert.deepEqual(internals.normalizeOpenMode(null), base)
    assert.deepEqual(internals.normalizeOpenMode({}), base)

    // A stored value survives, an unknown one falls back, a stale group is dropped.
    const stored = internals.normalizeOpenMode({
      enabled: false,
      fallback: 'sidebar',
      types: { markdown: 'system', html: 'sidebar', nonsense: 'sidebar' },
    })
    assert.equal(stored.enabled, false)
    assert.equal(stored.fallback, 'sidebar')
    assert.equal(stored.types.markdown, 'system')
    assert.equal(stored.types.html, 'sidebar')
    assert.equal(stored.types.nonsense, undefined, 'a group that no longer exists is dropped')
    // Every current group is present even when the stored object omitted it.
    for (const group of internals.OPEN_MODE_GROUPS) {
      assert.ok(['auto', 'sidebar', 'system'].includes(stored.types[group.id]), group.id)
    }
  })

  it('treats a missing enabled flag as on', () => {
    // Every version before this setting routed links; an old profile must not
    // stop opening them because the key is absent.
    assert.equal(internals.normalizeOpenMode({}).enabled, true)
    assert.equal(internals.normalizeOpenMode({ enabled: 'yes' }).enabled, true, 'non-boolean falls back')
    assert.equal(internals.normalizeOpenMode({ enabled: false }).enabled, false)
  })
})
