/**
 * Session status bar: derivation, switch handling, and placement.
 *
 * These cases cover the pure layer only. The React view is exercised through
 * the props it derives, so no browser and no React renderer is involved.
 */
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

const react = {
  Fragment: Symbol.for('test.fragment'),
  createElement(type, props, ...children) {
    const merged = { ...(props ?? {}) }
    if (children.length === 1) merged.children = children[0]
    else if (children.length > 1) merged.children = children
    return { type, props: merged, children }
  },
  useRef: () => ({ current: null }),
  useState: (initial) => [typeof initial === 'function' ? initial() : initial, () => {}],
  useEffect: () => {},
}
const primitives = { MenuItemButton: function MenuItemButton() {} }
const client = definition.factory((name) => {
  if (name === 'react') return react
  if (name === '@deepseek-ai/dsh-client-ui-primitives') return primitives
  throw new Error(`unexpected module: ${name}`)
})
const internals = client.__internals

/** Flatten the fake React element tree into a list of element nodes. */
function collectNodes(node, out = []) {
  if (Array.isArray(node)) {
    for (const child of node) collectNodes(child, out)
    return out
  }
  if (node === null || node === undefined || typeof node !== 'object') return out
  out.push(node)
  if (node.children !== undefined) collectNodes(node.children, out)
  return out
}

/**
 * Build a session summary row.
 * @param {string} id - session id.
 * @param {object} [overrides] - field overrides.
 * @returns {object} summary.
 */
function summaryOf(id, overrides = {}) {
  return {
    id,
    title: `title-${id}`,
    blank: false,
    running: false,
    updatedAt: 1_000,
    ...overrides,
  }
}

/**
 * Build a status entry.
 * @param {object} [fields] - status fields.
 * @returns {object} status entry.
 */
function statusOf(fields = {}) {
  return { running: false, completionUnread: false, pendingInteraction: undefined, ...fields }
}

/**
 * Build a session-list snapshot.
 * @param {Array<object>} rows - summaries.
 * @returns {object} list snapshot.
 */
function listOf(rows) {
  const byId = {}
  for (const row of rows) byId[row.id] = row
  return { ids: rows.map((row) => row.id), byId, phase: 'ready' }
}

/** Defaults matching the shipped settings. */
const DEFAULTS = {
  enabled: true,
  awaiting: true,
  failed: true,
  unread: true,
  running: true,
  today: false,
  pulse: true,
  style: 'filled',
  palette: 'native',
  custom: { awaiting: '#f59e0b', unread: '#7c3aed', running: '#4176e6', today: '#61666b' },
  radius: 'pill',
  solid: true,
}

describe('status bar settings', () => {
  it('returns the documented defaults', () => {
    assert.deepEqual(internals.defaultStatusBar(), DEFAULTS)
    // "today" ships off: it is a bulk count, not something waiting on a human.
    assert.equal(internals.defaultStatusBar().today, false)
  })

  it('keeps booleans and replaces everything else with the default', () => {
    assert.deepEqual(
      internals.normalizeStatusBar({ enabled: false, today: true, pulse: 'yes', unread: 0 }),
      { ...DEFAULTS, enabled: false, today: true },
    )
    assert.deepEqual(internals.normalizeStatusBar(null), DEFAULTS)
    assert.deepEqual(internals.normalizeStatusBar('nonsense'), DEFAULTS)
    assert.deepEqual(internals.normalizeStatusBar({ unexpected: 1 }), DEFAULTS)
  })

  it('fills absent fields so an older archive gains the new switches', () => {
    const legacy = internals.normalizeStatusBar({ enabled: true })
    assert.deepEqual(legacy, DEFAULTS)
  })
})

describe('host read state is authoritative', () => {
  it('keeps no local last-seen bookkeeping in the browser', () => {
    // The first-party `completionUnread` already folds in read marks from the
    // stock sidebar and the stock "Mark as read" menu item. A second local
    // `seen` timestamp resurrected reminders the host had cleared, so the
    // plugin must not carry one.
    const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
    assert.doesNotMatch(source, /dsh\.workbench-plus\.seen\.v1/u)
    assert.doesNotMatch(source, /markSeen|readSeen|writeSeen|seenTransitions|nextSeenStamp/u)
    for (const name of ['SEEN_KEY', 'SEEN_LIMIT', 'readSeen', 'writeSeen', 'nextSeenStamp', 'seenTransitions']) {
      assert.equal(internals[name], undefined, name + ' is retired')
    }
  })

  it('clears unread as soon as the host clears completionUnread, even when updatedAt moves', () => {
    const row = summaryOf('a', { updatedAt: 5_000 })
    // A stock "Mark as read" updates the host record but leaves updatedAt
    // alone (or moves it for unrelated metadata). The plugin must not invent
    // an unread state from its own timestamp comparison.
    assert.equal(internals.classifySession(row, statusOf({ completionUnread: false }), 0).unread, false)
    const view = internals.deriveStatusView({
      list: listOf([row]),
      workspaces: { items: [{ workspaceId: 'w', title: 'W', sessionIds: ['a'] }] },
      statuses: new Map([['a', statusOf({ completionUnread: false })]]),
      seen: { a: 1_000 },
      settings: DEFAULTS,
      now: 10_000,
    })
    assert.equal(view.counts.unread, 0)
    assert.equal(view.counts.attention, 0)
  })
})

describe('pending interaction classification', () => {
  it('recognises the three kinds and rejects anything else', () => {
    assert.equal(internals.pendingKindOf({ kind: 'approval' }), 'approval')
    assert.equal(internals.pendingKindOf({ kind: 'plan-review' }), 'plan-review')
    assert.equal(internals.pendingKindOf({ kind: 'question' }), 'question')
    assert.equal(internals.pendingKindOf('approval'), 'approval')
    assert.equal(internals.pendingKindOf({ kind: 'unknown' }), null)
    assert.equal(internals.pendingKindOf(undefined), null)
    assert.equal(internals.pendingKindOf(null), null)
    assert.equal(internals.pendingKindOf({}), null)
  })
})

describe('session classification', () => {
  it('lets a pending interaction outrank live activity', () => {
    const verdict = internals.classifySession(
      summaryOf('a'),
      statusOf({ running: true, pendingInteraction: { kind: 'question' } }),
      0,
      null,
    )
    assert.equal(verdict.awaiting, true)
    assert.equal(verdict.running, true)
    assert.equal(verdict.dot, 'warning')
  })

  it('lets live activity outrank the finished-but-unviewed reminder', () => {
    const verdict = internals.classifySession(
      summaryOf('a'),
      statusOf({ running: true, completionUnread: true }),
      0,
      null,
    )
    assert.equal(verdict.running, true)
    assert.equal(verdict.unread, true)
    assert.equal(verdict.dot, 'ongoing')
  })

  it('treats a running subagent as live activity', () => {
    const verdict = internals.classifySession(summaryOf('a'), statusOf(), 2, null)
    assert.equal(verdict.running, true)
    assert.equal(verdict.dot, 'ongoing')
  })

  it('treats completionUnread as unread with a done dot', () => {
    const verdict = internals.classifySession(summaryOf('a'), statusOf({ completionUnread: true }), 0, null)
    assert.equal(verdict.unread, true)
    assert.equal(verdict.awaiting, false)
    assert.equal(verdict.dot, 'done')
  })

  it('ties unread strictly to the host completion flag', () => {
    const row = summaryOf('a', { updatedAt: 5_000 })
    // A moved updatedAt alone is not an unread reminder.
    assert.equal(internals.classifySession(row, statusOf(), 0).unread, false)
    assert.equal(internals.classifySession(row, statusOf({ completionUnread: true }), 0).unread, true)
    // A cleared host flag clears the reminder regardless of updatedAt.
    assert.equal(internals.classifySession(row, statusOf({ completionUnread: false }), 0, 1_000, true).unread, false)
  })

  it('shows a failed completion as an error dot instead of a green done', () => {
    const verdict = internals.classifySession(
      summaryOf('a', { updatedAt: 5_000 }),
      statusOf({ completionUnread: true, completionFailed: true }),
      0,
    )
    assert.equal(verdict.failed, true)
    assert.equal(verdict.unread, false, 'a failure replaces the unread bucket so it is not counted twice')
    assert.equal(verdict.dot, 'error')
  })

  it('treats completionFailed as a failure even when the host omitted completionUnread', () => {
    const verdict = internals.classifySession(summaryOf('a'), statusOf({ completionFailed: true }), 0)
    assert.equal(verdict.failed, true)
    assert.equal(verdict.unread, false)
    assert.equal(verdict.dot, 'error')
  })

  it('lets a pending interaction outrank a failed completion in the dot', () => {
    const verdict = internals.classifySession(
      summaryOf('a'),
      statusOf({ completionFailed: true, pendingInteraction: { kind: 'approval' } }),
      0,
    )
    assert.equal(verdict.dot, 'warning')
    assert.equal(verdict.awaiting, true)
    assert.equal(verdict.failed, true)
  })

  it('stays idle when nothing applies', () => {
    const verdict = internals.classifySession(summaryOf('a'), undefined, 0, null)
    assert.deepEqual(
      { dot: verdict.dot, awaiting: verdict.awaiting, running: verdict.running, unread: verdict.unread },
      { dot: 'idle', awaiting: false, running: false, unread: false },
    )
  })

  it('falls back to the summary running flag without a status entry', () => {
    assert.equal(internals.classifySession(summaryOf('a', { running: true }), undefined, 0, null).running, true)
  })
})

describe('counts derivation', () => {
  it('counts each dimension across every workspace', () => {
    const list = listOf([
      summaryOf('waiting', { updatedAt: 9_000 }),
      summaryOf('done', { updatedAt: 8_000 }),
      summaryOf('busy', { updatedAt: 7_000 }),
      summaryOf('quiet', { updatedAt: 1_000 }),
    ])
    const statuses = new Map([
      ['waiting', statusOf({ pendingInteraction: { kind: 'approval' } })],
      ['done', statusOf({ completionUnread: true })],
      ['busy', statusOf({ running: true })],
      ['quiet', statusOf()],
    ])
    const view = internals.deriveStatusView({
      list,
      workspaces: { items: [{ workspaceId: 'w', title: 'W', sessionIds: ['waiting', 'done', 'busy', 'quiet'] }] },
      statuses,
      settings: DEFAULTS,
      now: 10_000,
    })
    // `now` is 1970-01-01T00:00:10Z, so local midnight is at or before every
    // stamp used here; all four rows therefore land in "today".
    assert.deepEqual(view.counts, { awaiting: 1, failed: 0, unread: 1, running: 1, today: 4, attention: 3 })
    assert.equal(view.total, 4)
  })

  it('leaves archived sessions, blank drafts and subagents out', () => {
    const list = listOf([
      summaryOf('archived'),
      summaryOf('blank', { blank: true }),
      summaryOf('child', { origin: 'subagent' }),
      summaryOf('normal'),
    ])
    const statuses = new Map([
      ['archived', statusOf({ completionUnread: true })],
      ['child', statusOf({ completionUnread: true })],
      ['normal', statusOf({ completionUnread: true })],
    ])
    const view = internals.deriveStatusView({
      list,
      workspaces: {
        items: [{ workspaceId: 'w', title: 'W', sessionIds: ['archived', 'blank', 'child', 'normal'] }],
        archivedSessionIds: ['archived'],
      },
      statuses,
      settings: DEFAULTS,
      now: 10_000,
    })
    // Only the row that survives every exclusion is counted: the archived row,
    // the blank draft (it is not the open session) and the subagent child are
    // all left out, so the bar never advertises something the list would not open.
    assert.equal(view.total, 1)
    assert.equal(view.counts.unread, 1)
  })

  it('marks the open session as current', () => {
    const list = listOf([
      summaryOf('open', { retainedBy: { mainView: 1 } }),
      summaryOf('other'),
    ])
    const view = internals.deriveStatusView({
      list,
      workspaces: { items: [] },
      statuses: new Map(),
      settings: DEFAULTS,
      now: 10_000,
    })
    assert.equal(view.currentId, 'open')
  })

  it('counts "today" from local midnight', () => {
    const now = new Date(2026, 11, 3, 15, 0, 0).getTime()
    const midnight = new Date(2026, 11, 3, 0, 0, 0).getTime()
    const list = listOf([
      summaryOf('fresh', { updatedAt: midnight + 60_000 }),
      summaryOf('stale', { updatedAt: midnight - 60_000 }),
    ])
    const view = internals.deriveStatusView({
      list,
      workspaces: { items: [{ workspaceId: 'w', title: 'W', sessionIds: ['fresh', 'stale'] }] },
      statuses: new Map([['fresh', statusOf()], ['stale', statusOf()]]),
      settings: DEFAULTS,
      now,
    })
    assert.equal(view.counts.today, 1)
  })

  it('groups rows by workspace and keeps an ungrouped tail', () => {
    const list = listOf([summaryOf('a'), summaryOf('b'), summaryOf('loose')])
    const view = internals.deriveStatusView({
      list,
      workspaces: { items: [{ workspaceId: 'w1', title: 'One', sessionIds: ['a'] }, { workspaceId: 'w2', title: 'Two', sessionIds: ['b'] }] },
      statuses: new Map([['a', statusOf({ completionUnread: true })], ['b', statusOf({ completionUnread: true })], ['loose', statusOf({ completionUnread: true })]]),
      settings: DEFAULTS,
      now: 10_000,
    })
    assert.deepEqual(view.groups.map((group) => group.key), ['w1', 'w2', '__ungrouped__'])
    assert.equal(view.groups[2].title, '')
  })

  it('tolerates a missing snapshot entirely', () => {
    const view = internals.deriveStatusView({ now: 10_000 })
    assert.deepEqual(view.counts, { awaiting: 0, failed: 0, unread: 0, running: 0, today: 0, attention: 0 })
    assert.deepEqual(view.groups, [])
    assert.equal(view.currentId, null)
  })

  it('counts a failed session under failed, not under unread', () => {
    const list = listOf([summaryOf('failed')])
    const view = internals.deriveStatusView({
      list,
      workspaces: { items: [{ workspaceId: 'w', title: 'W', sessionIds: ['failed'] }] },
      statuses: new Map([['failed', statusOf({ completionUnread: true, completionFailed: true })]]),
      settings: DEFAULTS,
      now: 10_000,
    })
    assert.equal(view.counts.failed, 1)
    assert.equal(view.counts.unread, 0)
    assert.equal(view.counts.attention, 1)
    assert.equal(view.groups[0].rows[0].dot, 'error')
    assert.equal(view.groups[0].rows[0].failed, true)
  })

  it('counts a session once in the rail total even when it fills two buckets', () => {
    // The same session can be running while an earlier completion is still
    // unread, or waiting while running. The wide bar shows both dimensions,
    // but the collapsed rail badge must still say "1 session".
    const list = listOf([summaryOf('both')])
    const view = internals.deriveStatusView({
      list,
      workspaces: { items: [{ workspaceId: 'w', title: 'W', sessionIds: ['both'] }] },
      statuses: new Map([['both', statusOf({ running: true, completionUnread: true })]]),
      settings: DEFAULTS,
      now: 10_000,
    })
    assert.equal(view.counts.running, 1)
    assert.equal(view.counts.unread, 1)
    assert.equal(view.counts.attention, 1)
    assert.equal(internals.attentionTotal(view.counts), 1)
  })

  it('counts running subagents from the client subagent catalog under their parent', () => {
    // Reproduces the stock sidebar derivation: child rows live in the parent's
    // projection catalog, and the child's own status decides whether it runs.
    // The parent itself is NOT running here: the runtime chip has to follow
    // the children, otherwise a background subagent is invisible.
    const parent = summaryOf('parent', { running: false })
    const child = summaryOf('child', { parentId: 'parent', origin: 'subagent', running: false })
    const list = {
      ids: ['parent'],
      byId: { parent, child },
      phase: 'ready',
      projectionsBySession: {
        parent: { values: { subagentCatalog: [{ id: 'child', mode: 'local' }] } },
      },
    }
    const statuses = new Map([
      ['parent', statusOf({ running: false })],
      ['child', statusOf({ running: true })],
    ])
    assert.equal(internals.runningChildCount(list, 'parent', statuses), 1)
    const view = internals.deriveStatusView({
      list,
      workspaces: { items: [{ workspaceId: 'w', title: 'W', sessionIds: ['parent'] }] },
      statuses,
      settings: DEFAULTS,
      now: 10_000,
    })
    assert.equal(view.counts.running, 1, 'a running child marks the parent as running')
    assert.equal(internals.attentionTotal(view.counts), 1)
  })

  it('falls back to parentId rows when no subagent catalog is present', () => {
    const list = listOf([
      summaryOf('parent', { running: false }),
      summaryOf('child', { parentId: 'parent', running: false, origin: 'subagent' }),
    ])
    const statuses = new Map([['child', statusOf({ running: true })]])
    assert.equal(internals.runningChildCount(list, 'parent', statuses), 1)
    assert.equal(internals.runningChildCount(list, 'parent'), 0, 'the child summary says it is not running')
  })

  it('shows the first-party displayTitle for a session that has no title yet', () => {
    const list = listOf([
      summaryOf('fresh', { title: undefined, displayTitle: 'dsh-workbench-plus' }),
      summaryOf('named', { title: 'Report', displayTitle: 'Report' }),
      summaryOf('idonly', { title: undefined, displayTitle: 'idonly' }),
    ])
    const view = internals.deriveStatusView({
      list,
      workspaces: { items: [{ workspaceId: 'w', title: 'W', sessionIds: ['fresh', 'named', 'idonly'] }] },
      statuses: new Map(),
      settings: DEFAULTS,
      now: 10_000,
    })
    const titles = Object.fromEntries(view.groups[0].rows.map((row) => [row.id, row.title]))
    assert.equal(titles.fresh, 'dsh-workbench-plus')
    assert.equal(titles.named, 'Report')
    assert.equal(titles.idonly, '', 'a raw session id falls back to the untitled label in the view')
  })
})

describe('workspace titles', () => {
  it('prefers the stored title, then the directory basename', () => {
    assert.equal(internals.workspaceTitle({ title: '  Hello  ' }), 'Hello')
    assert.equal(internals.workspaceTitle({ title: '', path: 'D:\\work\\goldeneyes' }), 'goldeneyes')
    assert.equal(internals.workspaceTitle({ title: '', path: '/home/user/project' }), 'project')
    assert.equal(internals.workspaceTitle({}), '')
    assert.equal(internals.workspaceTitle({ path: '' }), '')
  })
})

describe('chip visibility and tone', () => {
  it('hides a chip when its own switch is off or its count is zero', () => {
    const counts = { awaiting: 1, failed: 1, unread: 0, running: 2, today: 0 }
    assert.equal(internals.chipVisible('awaiting', counts, DEFAULTS), true)
    assert.equal(internals.chipVisible('failed', counts, DEFAULTS), true)
    assert.equal(internals.chipVisible('failed', counts, { ...DEFAULTS, failed: false }), false)
    assert.equal(internals.chipVisible('unread', counts, DEFAULTS), false)
    assert.equal(internals.chipVisible('running', counts, DEFAULTS), true)
    assert.equal(internals.chipVisible('today', counts, DEFAULTS), false)
    assert.equal(internals.chipVisible('awaiting', counts, { ...DEFAULTS, awaiting: false }), false)
  })

  it('renders nothing at all when the bar is switched off', () => {
    const counts = { awaiting: 3, failed: 3, unread: 3, running: 3, today: 3 }
    assert.equal(internals.chipVisible('awaiting', counts, { ...DEFAULTS, enabled: false }), false)
    assert.equal(internals.barTone(counts, { ...DEFAULTS, enabled: false }), null)
  })

  it('reports the strongest tone present, in urgency order', () => {
    const both = { awaiting: 1, failed: 1, unread: 2, running: 3, today: 4 }
    assert.equal(internals.barTone(both, DEFAULTS), 'awaiting')
    assert.equal(internals.barTone({ ...both, awaiting: 0 }, DEFAULTS), 'failed')
    assert.equal(internals.barTone({ ...both, awaiting: 0, failed: 0 }, DEFAULTS), 'unread')
    assert.equal(internals.barTone({ ...both, awaiting: 0, failed: 0, unread: 0 }, DEFAULTS), 'running')
    // "today" is off by default, so it never becomes the tone until enabled.
    assert.equal(internals.barTone({ ...both, awaiting: 0, failed: 0, unread: 0, running: 0 }, DEFAULTS), null)
    assert.equal(
      internals.barTone({ ...both, awaiting: 0, failed: 0, unread: 0, running: 0 }, { ...DEFAULTS, today: true }),
      'today',
    )
  })

  it('combines the attention counts for a hand-built counts object', () => {
    assert.equal(internals.attentionTotal({ awaiting: 1, unread: 2, running: 3, today: 9 }), 6)
    assert.equal(internals.attentionTotal({ awaiting: 1, failed: 2, unread: 3, running: 4 }), 10)
    assert.equal(internals.attentionTotal({}), 0)
    assert.equal(internals.attentionTotal({ attention: 1, awaiting: 1, unread: 1, running: 1 }), 1, 'a derived total is already deduplicated')
  })
})

describe('popover placement', () => {
  it('clamps both edges inside the window', () => {
    // A wide bar far right would push the popover off-screen without clamping.
    const placed = internals.placeBarPopover({ left: 1_200, top: 600 }, 1_280, 800)
    assert.equal(placed.left, 1_280 - placed.width - 8)
    assert.ok(placed.left + placed.width <= 1_280)
    assert.equal(placed.width, 360)
  })

  it('keeps a minimum width on a narrow window', () => {
    const placed = internals.placeBarPopover({ left: 0, top: 400 }, 220, 600)
    assert.equal(placed.width, 204)
    assert.equal(placed.left, 8)
  })

  it('sits above the anchor and never reports a negative offset', () => {
    assert.equal(internals.placeBarPopover({ left: 100, top: 500 }, 1_280, 800).bottom, 308)
    const degenerate = internals.placeBarPopover({ left: 100, top: 2_000 }, 1_280, 800)
    assert.ok(degenerate.bottom >= 8)
  })

  it('measures the current anchor and viewport through barPopoverPlacement', () => {
    const view = { innerWidth: 1_280, innerHeight: 800 }
    const wide = internals.barPopoverPlacement({ getBoundingClientRect: () => ({ left: 200, top: 700 }) }, view)
    assert.deepEqual(wide, { left: 200, bottom: 108, width: 360 })
    // A collapsed rail is narrower and sits at the same bottom: the popover
    // still opens at the rail's left edge, clamped to the window.
    const rail = internals.barPopoverPlacement({ getBoundingClientRect: () => ({ left: 4, top: 700 }) }, view)
    assert.equal(rail.left, 8)
    assert.equal(rail.bottom, 108)
    // Missing anchor / viewport fall back to the documented defaults.
    assert.equal(internals.barPopoverPlacement(null, view).left, 24)
    assert.deepEqual(internals.barPopoverPlacement(null, null), { left: 24, bottom: 808, width: 360 })
  })

  it('compares placements by their three visible numbers', () => {
    const placed = { left: 10, bottom: 20, width: 30 }
    assert.equal(internals.samePopoverPlacement(placed, placed), true)
    assert.equal(internals.samePopoverPlacement(placed, { ...placed }), true)
    assert.equal(internals.samePopoverPlacement(placed, { ...placed, left: 11 }), false)
    assert.equal(internals.samePopoverPlacement(placed, { ...placed, bottom: 21 }), false)
    assert.equal(internals.samePopoverPlacement(placed, { ...placed, width: 31 }), false)
    assert.equal(internals.samePopoverPlacement(null, placed), false)
    assert.equal(internals.samePopoverPlacement(placed, undefined), false)
    assert.equal(internals.samePopoverPlacement(null, null), true)
  })
})

describe('popover lifecycle while open', () => {
  /** Minimal window-like scheduler for the placement follower. */
  function fakeView({ raf = true, innerWidth = 1_280, innerHeight = 800 } = {}) {
    const frames = new Map()
    const listeners = new Map()
    let nextFrame = 0
    const view = {
      innerWidth,
      innerHeight,
      frames,
      listeners,
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, new Set())
        listeners.get(type).add(fn)
      },
      removeEventListener(type, fn) {
        listeners.get(type)?.delete(fn)
      },
      fireResize() {
        for (const fn of [...(listeners.get('resize') ?? [])]) fn()
      },
      flushFrame() {
        const pending = [...frames.values()]
        frames.clear()
        for (const fn of pending) fn(0)
      },
    }
    if (raf) {
      view.requestAnimationFrame = (fn) => {
        const id = ++nextFrame
        frames.set(id, fn)
        return id
      }
      view.cancelAnimationFrame = (id) => { frames.delete(id) }
    }
    return view
  }

  /** Fake React state cell for a placement updater. */
  function stateCell() {
    let value = null
    return {
      get: () => value,
      set: (updater) => {
        value = typeof updater === 'function' ? updater(value) : updater
      },
    }
  }

  function anchorAt(left, top) {
    return { getBoundingClientRect: () => ({ left, top }) }
  }

  it('follows anchor moves through animation frames without redundant writes', () => {
    // A fixed popover has to stay glued while the window resizes, the sidebar
    // is dragged, or a footer sibling mounts and shifts the bar. The follower
    // reads the current ref (which can point at a new .wbp-bar / .wbp-rail node)
    // and commits only when left / bottom / width actually moved.
    const view = fakeView()
    const cell = stateCell()
    const ref = { current: anchorAt(200, 700) }
    const stop = internals.installPopoverPlacementFollower(ref, cell.set, view)
    assert.deepEqual(cell.get(), { left: 200, bottom: 108, width: 360 })
    assert.equal(view.frames.size, 1, 'the next frame is scheduled')
    assert.equal(view.listeners.get('resize')?.size, 1, 'window resize also triggers a sync')

    ref.current = anchorAt(40, 600)
    view.flushFrame()
    assert.deepEqual(cell.get(), { left: 40, bottom: 208, width: 360 })
    assert.equal(view.frames.size, 1, 'the loop keeps running while open')

    // Same geometry on the next frame: the previous placement object survives,
    // which is what stops a React setState from re-rendering every frame.
    const unchanged = cell.get()
    view.flushFrame()
    assert.equal(cell.get(), unchanged)

    // A resize event alone also catches a viewport change that does not
    // currently change the anchor box.
    view.innerWidth = 300
    assert.equal(view.frames.size, 1)
    view.flushFrame()
    assert.equal(cell.get().width, 284)
    assert.equal(cell.get().left, 8)

    stop()
    assert.equal(view.frames.size, 0, 'cleanup cancels the pending frame')
    assert.equal(view.listeners.get('resize')?.size, 0, 'cleanup removes the listener')
    const last = cell.get()
    ref.current = anchorAt(5, 100)
    view.fireResize()
    assert.equal(cell.get(), last, 'a stopped follower never writes again')
  })

  it('falls back to window resize events when requestAnimationFrame is absent', () => {
    const view = fakeView({ raf: false })
    const cell = stateCell()
    const ref = { current: anchorAt(200, 700) }
    const stop = internals.installPopoverPlacementFollower(ref, cell.set, view)
    assert.deepEqual(cell.get(), { left: 200, bottom: 108, width: 360 })
    ref.current = anchorAt(60, 640)
    view.fireResize()
    assert.deepEqual(cell.get(), { left: 60, bottom: 168, width: 360 })
    stop()
    assert.equal(view.listeners.get('resize')?.size, 0)
  })

  it('does nothing without a window-like view', () => {
    const stop = internals.installPopoverPlacementFollower({ current: null }, () => { throw new Error('must not run') }, null)
    assert.equal(typeof stop, 'function')
    assert.doesNotThrow(stop)
  })

  it('shows the popover only while its chip is still on the bar', () => {
    const visible = [{ key: 'awaiting' }, { key: 'unread' }, { key: 'running' }]
    assert.equal(internals.popoverShouldShow(true, true, visible, 'running'), true)
    // The count for the open chip dropped to zero (or its switch was turned
    // off): the chip is gone from `visible`, so the popover must close.
    assert.equal(internals.popoverShouldShow(true, true, [{ key: 'awaiting' }], 'running'), false)
    // No popover when the user has it closed / disabled it / everything is empty.
    assert.equal(internals.popoverShouldShow(false, true, visible, 'running'), false)
    assert.equal(internals.popoverShouldShow(true, false, visible, 'running'), false)
    assert.equal(internals.popoverShouldShow(true, true, [], 'running'), false)
    assert.equal(internals.popoverShouldShow(true, true, null, 'running'), false)
  })

  it('wires the follower, auto-close and popover state into the component', () => {
    const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
    // One shared predicate decides rendering, click listeners and ARIA state, so
    // a vanished chip cannot leave an empty or ghost popover behind.
    assert.match(source, /var popupOpen = popoverShouldShow\(open, settings\.enabled === true, visible, mode\)/u)
    assert.match(source, /React\.useEffect\(function \(\) \{\s*if \(open && !popupOpen\) setOpen\(false\);\s*\}, \[open, popupOpen\]\)/u)
    assert.match(source, /React\.useEffect\(function \(\) \{\s*if \(!popupOpen\) return undefined;\s*return installPopoverPlacementFollower\(barRef, setPlacement, typeof window !== "undefined" \? window : null\);\s*\}, \[popupOpen\]\)/u)
    assert.match(source, /var popover = popupOpen && placement !== null/u)
    // Clicking outside / Escape only stays bound while the popover really shows.
    assert.match(source, /React\.useEffect\(function \(\) \{\s*if \(!popupOpen \|\| typeof document === "undefined"\) return undefined;/u)
    // The chips expose their open state and dialog nature to assistive tech.
    assert.match(source, /"aria-haspopup": "dialog",\s*"aria-expanded": popupOpen && mode === chip\.key \? "true" : "false"/u)
    assert.match(source, /"aria-expanded": popupOpen \? "true" : "false",\s*title: translate\(t, "barTitle"\)/u)
  })
})

describe('status popover keyboard and live announcements', () => {
  it('moves focus to the first row, or to the dialog when the filter is empty', () => {
    const calls = []
    const row = {
      focus(options) {
        calls.push([options])
      },
    }
    const popover = {
      querySelector(selector) {
        assert.equal(selector, '.wbp-popRow')
        return row
      },
      focus(options) {
        calls.push(['dialog', options])
      },
    }
    assert.equal(internals.popoverFocusTarget(popover), row)
    assert.equal(internals.focusPopoverOnOpen(popover), true)
    assert.deepEqual(calls, [[{ preventScroll: true }]])

    // An empty bucket renders the dialog itself with tabIndex="-1"; focus it
    // so the keyboard is not stranded behind the fixed popover.
    const emptyCalls = []
    const empty = {
      querySelector() { return null },
      focus() { emptyCalls.push('dialog') },
    }
    assert.equal(internals.popoverFocusTarget(empty), empty)
    assert.equal(internals.focusPopoverOnOpen(empty), true)
    assert.deepEqual(emptyCalls, ['dialog'])

    // A query failure falls back to the dialog; no target is a no-op.
    const fallbackCalls = []
    const broken = {
      querySelector() { throw new Error('not a DOM') },
      focus() { fallbackCalls.push('dialog') },
    }
    assert.equal(internals.focusPopoverOnOpen(broken), true)
    assert.deepEqual(fallbackCalls, ['dialog'])
    assert.equal(internals.focusPopoverOnOpen(null), false)

    // A focus option an old engine rejects must not leave focus behind.
    const retryCalls = []
    const oldEngine = {
      querySelector() {
        return {
          focus(options) {
            if (options !== undefined) throw new TypeError('options unsupported')
            retryCalls.push('selected')
          },
        }
      },
    }
    assert.equal(internals.focusPopoverOnOpen(oldEngine), true)
    assert.deepEqual(retryCalls, ['selected'])
  })

  it('returns focus to the opener only when focus is actually inside the popover', () => {
    const row = { focusCalls: 0 }
    const trigger = {
      isConnected: true,
      focusCalls: 0,
      focus() { trigger.focusCalls += 1 },
    }
    const popover = { contains(node) { return node === row } }
    assert.equal(internals.restorePopoverTriggerFocus(popover, trigger, { activeElement: row }), true)
    assert.equal(trigger.focusCalls, 1)

    // An outside click has already focused its own target; never pull focus
    // away from it just because the popover happened to close.
    const outside = {}
    assert.equal(internals.restorePopoverTriggerFocus(popover, trigger, { activeElement: outside }), false)
    assert.equal(trigger.focusCalls, 1)

    // A count dropping to zero removes its chip; that node cannot receive focus.
    assert.equal(
      internals.restorePopoverTriggerFocus(popover, { isConnected: false, focus() { trigger.focusCalls += 1 } }, { activeElement: row }),
      false,
    )
    assert.equal(trigger.focusCalls, 1)

    assert.equal(internals.restorePopoverTriggerFocus(null, trigger, { activeElement: row }), false)
    assert.equal(internals.restorePopoverTriggerFocus(popover, null, { activeElement: row }), false)
    assert.equal(internals.restorePopoverTriggerFocus(popover, trigger, { activeElement: null }), false)
    assert.equal(internals.restorePopoverTriggerFocus({ contains() { throw new Error('detached') } }, trigger, { activeElement: row }), false)
    assert.equal(trigger.focusCalls, 1)
  })

  it('announces only the chips that are actually rendered, in the active language', () => {
    const visible = [
      { key: 'awaiting', labelKey: 'barAwaiting' },
      { key: 'running', labelKey: 'barRunning' },
    ]
    const counts = { awaiting: 2, unread: 9, running: 1, today: 5 }
    const zhT = (key) => internals.zh[key] ?? key
    const enT = (key) => internals.en[key] ?? key
    assert.equal(
      internals.barLiveSummary(counts, visible, zhT),
      '会话状态：待确认 2，运行中 1',
    )
    assert.equal(
      internals.barLiveSummary(counts, visible, enT),
      'Session status: Waiting 2, Running 1',
    )
    // Zero / missing counts never throw, and an empty visible list still has
    // the sentence prefix rather than producing "undefined".
    assert.equal(internals.barLiveSummary(null, visible, enT), 'Session status: Waiting 0, Running 0')
    assert.equal(internals.barLiveSummary(counts, [], enT), 'Session status: ')
  })

  it('wires focus movement, trigger capture, Escape return and the live region into the component', () => {
    const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
    assert.match(source, /var triggerRef = React\.useRef\(null\);\s*var state = React\.useState\(false\);/u)
    assert.match(source, /var liveSummary = barLiveSummary\(view\.counts, visible, t\);/u)
    // The row list is mounted before the chips, so this post-render effect is
    // what puts a keyboard user inside it (and follows a changed filter).
    assert.match(
      source,
      /React\.useEffect\(function \(\) \{\s*if \(!popupOpen\) return undefined;\s*focusPopoverOnOpen\(popoverRef\.current\);\s*return undefined;\s*\}, \[popupOpen, mode\]\)/u,
    )
    // Only Escape hands focus back before closing, and only the popover's own
    // focused element counts as "inside".
    assert.match(source, /restorePopoverTriggerFocus\(popoverRef\.current, triggerRef\.current, document\);\s*setOpen\(false\);/u)
    assert.match(source, /onClick: function \(event\) \{ openWith\(chip\.key, event\); \}/u)
    assert.match(source, /triggerRef\.current = event\.currentTarget;/u)
    // Dialog itself is focusable for an empty result.
    assert.match(source, /role: "dialog",\s*tabIndex: -1,\s*"aria-label": translate\(t, "barTitle"\)/u)
    // Both the wide bar and the rail carry the live sentence; the rail's
    // accessible name is the sentence instead of only the generic title.
    const liveRegions = source.match(/className: "wbp-srOnly",\s*role: "status",\s*"aria-live": "polite",\s*"aria-atomic": "true",\s*\}, liveSummary\)/gu)
    assert.equal(liveRegions?.length, 2)
    assert.match(source, /"aria-label": liveSummary,\s*"aria-haspopup": "dialog",\s*"aria-expanded": popupOpen \? "true" : "false"/u)
  })
})

describe('relative time labels', () => {
  it('renders compact units', () => {
    // A translator that always misses falls back to the English copy, which is
    // the documented fail-open path; the unit has to change with the distance.
    const t = (key) => key
    assert.equal(internals.relativeTimeLabel(1_000, 1_000, t), 'now')
    assert.equal(internals.relativeTimeLabel(1_000, 1_000 + 5 * 60_000, t), '5 min')
    assert.equal(internals.relativeTimeLabel(1_000, 1_000 + 5 * 3_600_000, t), '5 h')
    assert.equal(internals.relativeTimeLabel(1_000, 1_000 + 5 * 86_400_000, t), '5 d')
  })
})

describe('status bar styles', () => {
  it('scopes its rules to its own root, except the guarded footer wrap rule', () => {
    // The footer slot is a shared list: styling the outlet would restyle other
    // plugins' entries, which is why every selector starts at .wbp- with one
    // documented exception. DSH 0.3's `.footerActions` is a non-wrapping row,
    // and cost-meter is the only thing that makes the outlet wrap — only while
    // its own card is mounted. Without it this 100%-wide bar is squeezed beside
    // Remote / arena. The single `:has(> [data-slot-item] > .wbp-bar)` rule puts
    // the wrapping layout back while our wide bar exists; it may only touch the
    // outlet's flex flow, never colours / boxes / typography of other entries.
    const outletRules = [...internals.BAR_CSS.matchAll(/\[data-slot="sidebar\.footer\.action"\][^{]*\{[^}]*\}/gu)].map((m) => m[0])
    assert.equal(outletRules.length, 1, 'only the guarded wrap rule may mention the shared outlet')
    assert.match(outletRules[0], /^\[data-slot="sidebar\.footer\.action"\]:has\(> \[data-slot-item\] > \.wbp-bar\) \{/u)
    assert.doesNotMatch(outletRules[0], /color|background|border|font|shadow|margin|padding/iu)
    assert.match(outletRules[0], /flex-wrap:\s*wrap/u)
    assert.match(internals.BAR_CSS, /^\.wbp-bar \{/mu)
  })

  it('gives each tone its own rule and respects reduced motion', () => {
    assert.match(internals.BAR_CSS, /\[data-tone="awaiting"\]/u)
    assert.match(internals.BAR_CSS, /\[data-tone="unread"\]/u)
    assert.match(internals.BAR_CSS, /\[data-tone="running"\]/u)
    assert.match(internals.BAR_CSS, /prefers-reduced-motion: reduce/u)
    assert.match(internals.BAR_CSS, /animation: none/u)
  })

  it('draws the pulsing count only while the awaiting tone is active', () => {
    assert.match(internals.BAR_CSS, /@keyframes wbp-pulse/u)
    // The pulse is keyed off the chip's own identity now, not the bar-wide tone:
    // every chip keeps its own colour, so a bar-wide tone no longer exists.
    assert.match(
      internals.BAR_CSS,
      /\.wbp-bar\[data-pulse="true"\] \.wbp-chip\[data-chip="awaiting"\] \.wbp-chipCount/u,
    )
  })

  it('never paints a control with a background that equals the card in light mode', () => {
    // In the light theme bg-base, bg-layer-1, bg-layer-2 and bg-layer-3 all
    // resolve to pure white. A switch track or badge drawn with one of them is
    // invisible on a white settings card — that shipped once and read as
    // "the preview switch is missing". Only a surface that also carries a
    // border and a shadow may use a layer token, because those draw the edge
    // the white fill cannot.
    const css = internals.BAR_CSS
    const offenders = []
    for (const line of css.split('\n')) {
      if (!/background:\s*var\(--dsw-alias-bg-layer-[123]\)/u.test(line)) continue
      offenders.push(line.trim())
    }
    assert.deepEqual(
      offenders,
      [
        // the popover: border + shadow
        'background: var(--dsw-alias-bg-layer-1); border: .5px solid var(--dsw-alias-border-l2);',
      ],
      'only surfaces with a border and a shadow may use a layer token',
    )
    // actually there, so the entry above is not a blanket permission.
  })

  it('keeps the switch track on a mid neutral so both states are visible', () => {
    assert.match(internals.BAR_CSS, /\.wbp-switchTrack \{[^}]*background: var\(--dsw-alias-state-idle-primary\)/u)
    assert.match(internals.BAR_CSS, /\.wbp-switchTrack\[data-on="true"\] \{ background: var\(--dsw-alias-state-business-primary\)/u)
    // A hairline keeps the thumb readable against the off track.
    assert.match(internals.BAR_CSS, /\.wbp-switchThumb \{[^}]*box-shadow/u)
  })




  it('states which link forms the settings reach', () => {
    // The opening settings act on file:/// URLs only. A bare path in a
    // transcript is rendered as inline code with no path on the DOM, and DSH
    // opens it itself — always in the sidebar preview. Without a note saying
    // so, a reader sets `.html` to the system program, clicks a bare path,
    // sees the sidebar anyway, and concludes the setting is broken.
    for (const dict of [internals.zh, internals.en]) {
      assert.equal(typeof dict.openModeScope, 'string', 'a scope note exists')
      assert.match(dict.openModeScope, /file:\/\/\//u, 'it names the form that works')
    }
    // The note is rendered, not just defined.
    const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
    assert.match(source, /translate\(t, "openModeScope"\)/u, 'the note is mounted')
  })


  it('injects the service that carries the switch to the Host', () => {
    // A service absent from `inject` is absent from `ctx`, and reading an
    // absent property is not an error — it is `undefined`. The write then
    // returns early and nothing reaches the profile, so the switch appears to
    // work in the browser while the Host keeps registering the skill. That is
    // exactly what shipped: the patch file was never touched by a toggle.
    const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
    const match = source.match(/var inject = \[([^\]]*)\]/u)
    assert.ok(match !== null, 'the plugin declares an inject list')
    assert.match(match[1], /configForms/u, 'configForms must be injected')

    // And the guard that silently swallowed the failure is gone in spirit:
    // the call site must actually reach the service.
    const call = source.indexOf('function syncHostFlag')
    assert.ok(call !== -1, 'the shared Host-sync helper is present')
    const install = source.indexOf('function installHostSync')
    assert.ok(install !== -1, 'the subscription helper is present')
    assert.match(source.slice(install, install + 1600), /ctx\.configForms\.get\(ENTRY_ID\)/u)
    assert.match(source, /function syncLinkEnabled\(enabled\)/u, 'the link switch is mirrored')
    assert.match(source, /function syncShellEnabled\(enabled\)/u, 'the terminal switch is mirrored')
  })
  it('addresses the config form by loader entry id, not package name', () => {
    // configForms keys a form by the `id` on the loader row. That row reads
    // `id: workbench-plus` / `name: dsh-workbench-plus`, so asking for the
    // package name produced a form for an entry that does not exist: the
    // write was refused, the switch flipped in the browser, and the Host
    // never learned about it — which is why turning the switch off left the
    // skill registered on the next boot.
    assert.equal(internals.ENTRY_ID, 'workbench-plus')
    assert.notEqual(internals.ENTRY_ID, internals.PACKAGE_ID)

    const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
    const call = source.indexOf('ctx.configForms.get(')
    assert.ok(call !== -1, 'the config form is requested')
    const arg = source.slice(call, call + 60)
    assert.match(arg, /ctx\.configForms\.get\(ENTRY_ID\)/u, 'the form is keyed by the entry id')
    assert.doesNotMatch(arg, /configForms\.get\(PACKAGE_ID\)/u, 'never by the package name')
  })

  it('declares the same id in the loader patch as the client probes', () => {
    // The two halves have to agree on this string: the patch is where the id is
    // written, and the client is where it is read back.
    const patch = readFileSync(new URL('../cordis.patch.yml', import.meta.url), 'utf8')
    assert.match(patch, new RegExp('- id: ' + internals.ENTRY_ID + '\\b', 'u'), 'patch declares the entry id')
    assert.match(patch, /name: dsh-workbench-plus/u, 'and the package name on the same row')
    assert.match(patch, /linkEnabled: true/u, 'and seeds the switch so apply() receives it')
    assert.match(patch, /shellEnabled: true/u, 'and seeds the terminal auto-detection switch')
  })
  it('names the extensions each group claims in a hover target', () => {
    // A group called "Code" could plausibly hold anything, so the mapping has
    // to be visible somewhere. The tooltip carries it, and it is built from
    // OPEN_MODE_GROUPS rather than a second hand-written list — a copy would
    // drift the moment an extension is added.
    const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
    const start = source.indexOf('var selectRow = function')
    assert.ok(start !== -1, 'selectRow exists')
    const end = source.indexOf('var autoCount', start)
    const body = source.slice(start, end === -1 ? undefined : end)

    assert.match(body, /extensions\b/u, 'the row takes an extension list')
    assert.match(body, /wbp-info/u, 'with the class the stylesheet draws')
    assert.match(body, /title: extensionText/u, 'the list rides the native title')
    assert.match(body, /aria-label/u, 'screen readers get it too')
    // Two hover layers shipped once: the platform already draws a tooltip for
    // title, so a second one must not exist.
    assert.doesNotMatch(body, /data-tip/u, 'no second hover layer')
    assert.doesNotMatch(internals.BAR_CSS, /wbp-info::after/u, 'and no CSS bubble either')

    // The groups are the single source: every one has a non-empty list.
    for (const group of internals.OPEN_MODE_GROUPS) {
      assert.ok(Array.isArray(group.extensions) && group.extensions.length > 0, group.id + ' has extensions')
    }
  })

  it('ships all four looks, four palettes and three corner shapes', () => {
    for (const style of internals.BAR_STYLES) {
      assert.match(internals.BAR_CSS, new RegExp(`data-style="${style}"`, 'u'), `missing style ${style}`)
    }
    for (const palette of internals.BAR_PALETTES) {
      if (palette === 'default') {
        // "default" is the palette defined on the base .wbp-bar rule, so it has
        // no attribute selector of its own; what matters is that all three
        // colour keys are declared somewhere on a bare .wbp-bar rule.
        const bases = [...internals.BAR_CSS.matchAll(/\.wbp-bar(?:, \.wbp-rail, \.wbp-pop)? \{([\s\S]*?)\}/gu)].map((m) => m[1])
        const paletteBase = bases.find((body) => body.includes('--wbp-a:'))
        assert.notEqual(paletteBase, undefined, 'base palette rule missing')
        assert.match(paletteBase, /--wbp-a:/u)
        assert.match(paletteBase, /--wbp-u:/u)
        assert.match(paletteBase, /--wbp-r:/u)
        continue
      }
      assert.match(internals.BAR_CSS, new RegExp(`data-palette="${palette}"`, 'u'), `missing palette ${palette}`)
    }
    for (const radius of internals.BAR_RADII) {
      assert.match(internals.BAR_CSS, new RegExp(`data-radius="${radius}"`, 'u'), `missing radius ${radius}`)
    }
  })

  it('gives every chip its own colour instead of a bar-wide tone', () => {
    // The old design tinted all chips with the strongest tone, which made the
    // colour depend on which switches were on. Each chip now owns its colour.
    assert.match(internals.BAR_CSS, /\.wbp-chip\[data-chip="awaiting"\] \{ --wbp-c:/u)
    assert.match(internals.BAR_CSS, /\.wbp-chip\[data-chip="failed"\] \{ --wbp-c: var\(--dsw-alias-state-error-primary\)/u)
    assert.match(internals.BAR_CSS, /\.wbp-chip\[data-chip="unread"\] \{ --wbp-c:/u)
    assert.match(internals.BAR_CSS, /\.wbp-chip\[data-chip="running"\] \{ --wbp-c:/u)
    // No rule may recolour every chip from the bar's tone attribute.
    assert.doesNotMatch(internals.BAR_CSS, /data-tone="[a-z]+"\] \.wbp-chip \{/u)
  })

  it('animates the number swap and the chip entry, and honours reduced motion', () => {
    assert.match(internals.BAR_CSS, /@keyframes wbp-num-in/u)
    assert.match(internals.BAR_CSS, /@keyframes wbp-chip-in/u)
    assert.match(internals.BAR_CSS, /@keyframes wbp-pop-in/u)
    // The reduced-motion block must actually switch the chip animations off.
    const index = internals.BAR_CSS.indexOf('@media (prefers-reduced-motion: reduce)')
    assert.notEqual(index, -1, 'reduced-motion block missing')
    const block = internals.BAR_CSS.slice(index, index + 400)
    assert.match(block, /animation: none !important/u)
  })

  it('degrades the solid styles when the solid switch is off', () => {
    assert.match(internals.BAR_CSS, /data-style="filled"\]\[data-solid="false"\]/u)
    assert.match(internals.BAR_CSS, /data-style="gradient"\]\[data-solid="false"\]/u)
  })

  it('adds the icon + number style as a fifth look, disabled corners included', () => {
    // The fifth look replaces the chip surface with the stock StateDot icon plus
    // the number. It lives in Appearance (like the other four looks); corners
    // stay a pure radius control and are greyed out while this look is active.
    assert.ok(internals.BAR_STYLES.includes('glyph'), 'glyph is a real style value')
    assert.equal(internals.normalizeStatusBar({ style: 'glyph' }).style, 'glyph')
    // The chosen radius is kept, so switching back restores it.
    assert.equal(internals.normalizeStatusBar({ style: 'glyph', radius: 'square' }).radius, 'square')
    assert.match(internals.BAR_CSS, /\.wbp-bar\[data-style="glyph"\] \.wbp-chip \{/u, 'glyph rule exists')
    assert.match(internals.BAR_CSS, /\.wbp-bar\[data-style="glyph"\] \.wbp-chip \.wbp-chipLabel \{ display: none; \}/u, 'label hidden')
    assert.match(internals.BAR_CSS, /\.wbp-glyph \{ display: none; \}/u, 'glyph icon hidden in other styles')
    assert.match(internals.BAR_CSS, /\.wbp-bar\[data-style="glyph"\] \.wbp-glyph::after \{/u, 'stock dot core drawn by the icon span')
    assert.match(internals.BAR_CSS, /\.wbp-bar\[data-style="glyph"\] \.wbp-glyph\[data-glyph="running"\] \{ width: 14px; height: 14px; \}/u, 'running spinner uses the 14px OngoingLoader size')
    assert.match(internals.BAR_CSS, /@keyframes wbp-glyph-rotate/u, 'spinner rotates')
    assert.match(internals.BAR_CSS, /@keyframes wbp-glyph-breathe-left/u, 'spinner arcs breathe')
    // Reduced motion must stop the spinner too.
    const reduceBlock = internals.BAR_CSS.slice(internals.BAR_CSS.indexOf('@media (prefers-reduced-motion: reduce)'))
    assert.match(reduceBlock, /\.wbp-glyphRotor, \.wbp-glyphArc \{ animation: none; \}/u, 'spinner obeys reduced motion')
    // Copy in both locales, and the corner-off note.
    for (const dict of [internals.zh, internals.en]) {
      assert.ok(dict['style.glyph'], 'style label exists')
      assert.ok(dict.settingRadiusOff, 'corner-off note exists')
    }
  })

  it('greys the corner group out while the icon + number style is active', () => {
    // The corners are meaningless without a container; keep the control in place
    // (so the group does not move around) but disable it and explain why. The
    // glyph option is the fifth entry of the Appearance choices.
    const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
    assert.match(source, /\{ key: "glyph", labelKey: "style\.glyph" \},/u, 'fifth style option present')
    assert.match(source, /"radius", settings\.style === "glyph"\)/u, 'corner group disabled in glyph mode')
    assert.match(source, /translate\(t, "settingRadiusOff"\)/u, 'the reason is shown')
  })

  it('makes the popover row markers follow the chosen palette and style', () => {
    // The list a chip opens is part of the same status bar, so its leading
    // markers must not keep the old fixed tokens: they use the active palette
    // variables, and in the icon + number style they show the stock dot / spinner.
    assert.match(internals.BAR_CSS, /\.wbp-dot\[data-dot="warning"\] \{ --wbp-dot-c: var\(--wbp-a\); \}/u, 'awaiting dot uses the palette amber')
    assert.match(internals.BAR_CSS, /\.wbp-dot\[data-dot="ongoing"\] \{ --wbp-dot-c: var\(--wbp-r\); \}/u, 'running dot uses the palette running colour')
    assert.match(internals.BAR_CSS, /\.wbp-dot\[data-dot="done"\] \{ --wbp-dot-c: var\(--wbp-u\); \}/u, 'done / unread dot uses the palette unread colour')
    assert.match(internals.BAR_CSS, /\.wbp-dot\[data-dot="error"\] \{ --wbp-dot-c: var\(--dsw-alias-state-error-primary\); \}/u, 'failed dot uses the stock error colour')
    assert.doesNotMatch(internals.BAR_CSS, /\.wbp-dot\[data-dot="(?:warning|ongoing|done)"\] \{ background:/u, 'no fixed token left on row dots')
    // The popover is its own palette / style scope, so the list still follows
    // the settings while it hangs off the collapsed rail.
    assert.match(internals.BAR_CSS, /\.wbp-bar\[data-palette="native"\], \.wbp-rail\[data-palette="native"\], \.wbp-pop\[data-palette="native"\] \{/u, 'palette reaches the rail and the popover')
    assert.match(internals.BAR_CSS, /\.wbp-pop\[data-style="glyph"\] \.wbp-dot \{ position: relative; width: 10px; height: 10px; background: transparent; \}/u, 'glyph dot uses the 10px StateDot slot')
    assert.match(internals.BAR_CSS, /\.wbp-pop\[data-style="glyph"\] \.wbp-dot::after \{/u, 'glyph dot paints the 6px core')
    assert.match(internals.BAR_CSS, /\.wbp-pop\[data-style="glyph"\] \.wbp-dot\[data-dot="ongoing"\] \{ width: 14px; height: 14px;/u, 'running row uses the 14px spinner slot')
    assert.match(internals.BAR_CSS, /\.wbp-rail\[data-tone="unread"\] \.wbp-railButton \{ color: var\(--wbp-u\); \}/u, 'rail follows the unread colour')
    assert.match(internals.BAR_CSS, /\.wbp-rail\[data-tone="running"\] \.wbp-railButton \{ color: var\(--wbp-r\); \}/u, 'rail follows the running colour')
    assert.match(internals.BAR_CSS, /\.wbp-rail\[data-tone="failed"\] \.wbp-railButton \{ color: var\(--dsw-alias-state-error-primary\); \}/u, 'rail follows the failed colour')
    const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
    const pop = source.slice(source.indexOf('className: "wbp-pop"'), source.indexOf('className: "wbp-pop"') + 700)
    assert.match(pop, /"data-style": settings\.style/u, 'popover carries the active style')
    assert.match(pop, /"data-palette": settings\.palette/u, 'popover carries the active palette')
    assert.match(source, /settings\.style === "glyph" && entry\.row\.dot === "ongoing"/u, 'running rows switch to the spinner in glyph mode')
    assert.match(source, /data-style": settings\.style,\s*\n\s*"data-palette": settings\.palette,\s*\n\s*"data-solid": settings\.solid/u, 'collapsed rail carries the same settings')
  })

  it('opts every full-round status shape out of the DSH 0.4 corner-shape theme', () => {
    // DSH 0.4's theme sets corner-shape: superellipse(1.5) on every element and
    // pseudo-element. A 50%-radius box then draws a squircle (a rounded square
    // at 6-14px) unless its own rule pairs corner-shape: round with border-radius.
    // First-party StateDot.module.css does exactly this; keep every plugin
    // circle and capsule on the same opt-out list.
    const mustBeRound = (css, selector) => {
      const escaped = selector.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')
      const match = new RegExp(`^\\s*${escaped}`, 'mu').exec(css)
      assert.notEqual(match, null, `${selector} rule exists`)
      const block = css.slice(match.index, css.indexOf('}', match.index))
      assert.match(block, /corner-shape: round;/u, `${selector} keeps circular corners`)
    }
    for (const selector of [
      '.wbp-dot {',
      '.wbp-pop[data-style="glyph"] .wbp-dot::after {',
      '.wbp-bar[data-style="dots"] .wbp-chip::before {',
      '.wbp-bar[data-style="glyph"] .wbp-glyph::after {',
      '.wbp-glyphTrack, .wbp-glyphArc {',
      '.wbp-railBadge {',
      '.wbp-bar[data-radius="pill"] .wbp-chip, .wbp-bar[data-radius="pill"] .wbp-chipCount {',
      '.wbp-switchTrack {',
      '.wbp-switchThumb {',
      '.wbp-info {',
    ]) mustBeRound(internals.BAR_CSS, selector)
    mustBeRound(internals.DOCK_CSS, '[data-dsh-dock-handle]::after {')
    // The small and square chip radii are not effectively uncapped: they follow
    // the theme's superellipse surface instead of forcing every chip to round.
    assert.doesNotMatch(internals.BAR_CSS, /^\.wbp-chip \{[^}]*corner-shape:/mu, 'small/square chips keep the theme surface')
  })

  it('restores a wrapping footer row while the status bar is mounted', () => {
    // First-party `.footerActions` is a single non-wrapping flex row. cost-meter
    // turns the shared footer outlet into a wrapping container, but only while
    // its own card is mounted; without cost-meter our 100%-wide bar shrinks into
    // the leftover space (chips wrap vertically, Remote collapses to an icon).
    // The guarded :has() rule restores wrapping only for our wide bar.
    const rule = internals.BAR_CSS.match(/\[data-slot="sidebar\.footer\.action"\]:has\(> \[data-slot-item\] > \.wbp-bar\) \{([^}]*)\}/u)
    assert.notEqual(rule, null, 'guarded footer wrap rule exists')
    assert.match(rule[1], /display: flex !important;/u, 'beats the outlet inline display: contents')
    assert.match(rule[1], /flex: 1 1 auto;/u)
    assert.match(rule[1], /min-width: 0;/u)
    assert.match(rule[1], /flex-wrap: wrap;/u, 'siblings may wrap onto their own rows')
    assert.match(rule[1], /align-content: flex-start;/u)
    // Only our wide bar arms the rule; the collapsed rail must not.
    const guards = [...internals.BAR_CSS.matchAll(/\[data-slot="sidebar\.footer\.action"\][^{]*\{/gu)].map((m) => m[0])
    assert.equal(guards.length, 1, 'exactly one rule may touch the shared outlet')
    assert.match(guards[0], /> \.wbp-bar\)/u)
    assert.doesNotMatch(guards[0], /wbp-rail/u)
    // It changes flex flow only — no colours, fonts or box metrics for siblings.
    assert.doesNotMatch(rule[1], /color|background|font|padding|margin|border|height:/u)
  })
})

describe('appearance settings', () => {
  it('defaults to the recommended look', () => {
    const bar = internals.defaultStatusBar()
    assert.equal(bar.style, 'filled')
    assert.equal(bar.palette, 'native')
    assert.equal(bar.radius, 'pill')
    assert.equal(bar.solid, true)
  })

  it('accepts every documented value', () => {
    for (const style of internals.BAR_STYLES) {
      assert.equal(internals.normalizeStatusBar({ style }).style, style)
    }
    for (const palette of internals.BAR_PALETTES) {
      assert.equal(internals.normalizeStatusBar({ palette }).palette, palette)
    }
    for (const radius of internals.BAR_RADII) {
      assert.equal(internals.normalizeStatusBar({ radius }).radius, radius)
    }
  })

  it('falls back to the default for an unknown or wrong-typed value', () => {
    const base = internals.defaultStatusBar()
    assert.equal(internals.normalizeStatusBar({ style: 'neon' }).style, base.style)
    assert.equal(internals.normalizeStatusBar({ palette: 42 }).palette, base.palette)
    assert.equal(internals.normalizeStatusBar({ radius: null }).radius, base.radius)
    assert.equal(internals.normalizeStatusBar({ style: '' }).style, base.style)
  })

  it('round-trips the appearance through storage', () => {
    const map = new Map()
    const storage = {
      getItem: (key) => (map.has(key) ? map.get(key) : null),
      setItem: (key, value) => map.set(key, value),
    }
    internals.writePrefs(storage, {
      position: 'right',
      height: null,
      statusBar: { ...internals.defaultStatusBar(), style: 'dots', palette: 'cool', radius: 'square', solid: false },
    })
    const back = internals.readPrefs(storage).statusBar
    assert.equal(back.style, 'dots')
    assert.equal(back.palette, 'cool')
    assert.equal(back.radius, 'square')
    assert.equal(back.solid, false)
  })

  it('offers three colour keys for presets and four for the custom palette swatch', () => {
    for (const palette of internals.BAR_PALETTES) {
      const swatch = internals.PALETTE_SWATCHES[palette]
      assert.ok(Array.isArray(swatch), `${palette} swatch missing`)
      assert.equal(swatch.length, palette === 'custom' ? 4 : 3, `${palette} must show its own colour count`)
      for (const colour of swatch) {
        // The native palette follows the theme, so its swatch names design
        // tokens; the other presets freeze one theme's hex values.
        assert.match(colour, /^(#[0-9a-f]{6}|var\(--dsw-alias-[a-z0-9-]+\))$/iu)
      }
    }
    // "today" only joins the colour set in custom mode; the presets stay at 3.
    assert.deepEqual(internals.CUSTOM_PALETTE_KEYS, ['awaiting', 'unread', 'running', 'today'])
  })

  it('keeps the existing palettes intact and only adds native as the new default', () => {
    // Users who already picked a palette must keep exactly the colours they
    // had: "default" and the three named presets are untouched, and the new
    // "native" palette is a separate key. The default flips to native only for
    // people who never chose one.
    assert.ok(internals.BAR_PALETTES.includes('native'), 'native palette is offered')
    assert.equal(internals.defaultStatusBar().palette, 'native', 'native is the new default')
    // A stored old choice is still allowed and stays what it was.
    for (const old of ['default', 'cool', 'soft', 'strong']) {
      assert.equal(internals.normalizeStatusBar({ palette: old }).palette, old, `${old} survives an upgrade`)
    }
    // The four pre-existing palettes keep their old colour tokens.
    const bases = [...internals.BAR_CSS.matchAll(/\.wbp-bar(?:, \.wbp-rail, \.wbp-pop)? \{([\s\S]*?)\}/gu)].map((m) => m[1])
    const paletteBase = bases.find((body) => body.includes('--wbp-a:'))
    assert.match(paletteBase, /--wbp-u:\s*var\(--dsw-alias-state-done-primary\)/u, 'default keeps the old unread colour')
    assert.match(paletteBase, /--wbp-r:\s*var\(--dsw-alias-state-business-primary\)/u, 'default keeps the old running colour')
    for (const preset of ['cool', 'soft', 'strong']) {
      const block = internals.BAR_CSS.match(new RegExp(`\\.wbp-bar\\[data-palette="${preset}"\\][^{]*\\{([\\s\\S]*?)\\}`, 'u'))
      assert.notEqual(block, null, `${preset} block exists`)
      assert.match(block[1], /--wbp-a:\s*#[0-9a-f]{6}/iu, `${preset} keeps its fixed hex`)
    }
  })

  it('paints the native palette with the same tokens the stock StateDot uses', () => {
    const block = internals.BAR_CSS.match(/\.wbp-bar\[data-palette="native"\][^{]*\{([\s\S]*?)\}/u)
    assert.notEqual(block, null, 'native palette rule exists')
    assert.match(block[1], /--wbp-a:\s*var\(--dsw-alias-state-warn-primary\)/u, 'awaiting is warn-primary')
    assert.match(block[1], /--wbp-u:\s*var\(--dsw-alias-state-success-primary\)/u, 'unread is success-primary')
    assert.match(block[1], /--wbp-r:\s*var\(--dsw-alias-label-tertiary\)/u, 'running is label-tertiary')
    // The swatch names the same tokens so it tracks the theme too.
    assert.deepEqual(internals.PALETTE_SWATCHES.native, [
      'var(--dsw-alias-state-warn-primary)',
      'var(--dsw-alias-state-success-primary)',
      'var(--dsw-alias-label-tertiary)',
    ])
    assert.ok(internals.zh['palette.native'], 'zh label exists')
    assert.ok(internals.en['palette.native'], 'en label exists')
  })

  it('renames the old default palette without changing its saved value', () => {
    // "Default" would now be ambiguous: the new default is "DSH native". The
    // old default keeps its key (`default`) so a saved choice survives, but
    // the label reads "Classic" / "经典" — including for users who had picked
    // it before the upgrade.
    assert.equal(internals.zh['palette.default'], '经典')
    assert.equal(internals.en['palette.default'], 'Classic')
    assert.equal(internals.zh['palette.native'], 'DSH 原生')
    assert.equal(internals.en['palette.native'], 'DSH native')
    assert.equal(internals.normalizeStatusBar({ palette: 'default' }).palette, 'default', 'stored value stays default')
  })
})

describe('custom palette', () => {
  const CUSTOM = { awaiting: '#112233', unread: '#445566', running: '#778899', today: '#aabbcc' }

  it('seeds the custom palette from classic colours plus a neutral today', () => {
    assert.ok(internals.BAR_PALETTES.includes('custom'), 'custom is a real palette value')
    assert.deepEqual(internals.defaultStatusBar().custom, {
      awaiting: '#f59e0b', unread: '#7c3aed', running: '#4176e6', today: '#61666b',
    })
    assert.deepEqual(internals.defaultCustomPalette(), internals.defaultStatusBar().custom)
    assert.deepEqual(internals.CUSTOM_PALETTE_KEYS, ['awaiting', 'unread', 'running', 'today'])
  })

  it('validates hex values one key at a time and keeps the rest on bad input', () => {
    assert.equal(internals.normalizePaletteColor('#ABCdef', null), '#abcdef')
    assert.equal(internals.normalizePaletteColor('aabbcc', null), '#aabbcc')
    assert.equal(internals.normalizePaletteColor(' #123456 ', '#000000'), '#123456')
    assert.equal(internals.normalizePaletteColor('#12345', '#000000'), '#000000')
    assert.equal(internals.normalizePaletteColor('red', null), null)
    assert.equal(internals.normalizePaletteColor(null, '#abcdef'), '#abcdef')

    const cleaned = internals.normalizeCustomPalette({
      awaiting: '#10B981', unread: 'not-a-colour', running: 42, today: '#A855F7', extra: '#000000',
    })
    assert.deepEqual(cleaned, { awaiting: '#10b981', unread: '#7c3aed', running: '#4176e6', today: '#a855f7' })
    assert.equal(Object.prototype.hasOwnProperty.call(cleaned, 'extra'), false)

    const bar = internals.normalizeStatusBar({ palette: 'custom', custom: { awaiting: '#10B981' } })
    assert.equal(bar.palette, 'custom', 'custom is accepted')
    assert.deepEqual(bar.custom, { awaiting: '#10b981', unread: '#7c3aed', running: '#4176e6', today: '#61666b' }, 'missing keys keep defaults')
    assert.equal(internals.normalizeStatusBar({ palette: 'custom', custom: 'nonsense' }).custom.awaiting, '#f59e0b')
    assert.equal(internals.normalizeStatusBar({ palette: 'custom', custom: null }).custom.today, '#61666b')
  })

  it('round-trips the custom palette through storage', () => {
    const map = new Map()
    const storage = {
      getItem: (key) => (map.has(key) ? map.get(key) : null),
      setItem: (key, value) => map.set(key, value),
    }
    internals.writePrefs(storage, {
      position: 'right', height: null,
      statusBar: { ...internals.defaultStatusBar(), palette: 'custom', custom: CUSTOM },
    })
    const back = internals.readPrefs(storage).statusBar
    assert.equal(back.palette, 'custom')
    assert.deepEqual(back.custom, CUSTOM)
    const stored = JSON.parse(map.get(internals.STORAGE_KEY))
    assert.equal(stored.statusBar.custom.today, '#aabbcc', 'writePrefs must persist all four custom colours')
  })

  it('turns the custom colours into CSS custom properties, including today', () => {
    const vars = internals.customPaletteVars({
      awaiting: '#0EA5E9', unread: '#16A34A', running: '#F97316', today: '#A855F7',
    })
    assert.equal(vars['--wbp-a'], '#0ea5e9')
    assert.equal(vars['--wbp-u'], '#16a34a')
    assert.equal(vars['--wbp-r'], '#f97316')
    assert.equal(vars['--wbp-t'], '#a855f7')
    assert.equal(vars['--wbp-a-soft'], 'color-mix(in srgb, #0ea5e9 12%, transparent)')
    assert.equal(vars['--wbp-t-soft'], 'color-mix(in srgb, #a855f7 12%, transparent)')
    // A bad colour never reaches CSS.
    const safe = internals.customPaletteVars({ today: 'javascript:' })
    assert.equal(safe['--wbp-t'], '#61666b')
  })

  it('only lets custom mode recolour today', () => {
    // The base rule keeps today neutral for every preset; only the custom
    // selector swaps today to --wbp-t / --wbp-t-soft.
    assert.match(internals.BAR_CSS, /\.wbp-chip\[data-chip="today"\] \{ --wbp-c: var\(--dsw-alias-label-secondary\); --wbp-soft: var\(--dsw-alias-interactive-bg-hover\); \}/u)
    assert.match(internals.BAR_CSS, /\.wbp-bar\[data-palette="custom"\] \.wbp-chip\[data-chip="today"\] \{ --wbp-c: var\(--wbp-t\); --wbp-soft: var\(--wbp-t-soft\); \}/u)
    const base = [...internals.BAR_CSS.matchAll(/\.wbp-bar(?:, \.wbp-rail, \.wbp-pop)? \{([\s\S]*?)\}/gu)].map((m) => m[1]).find((body) => body.includes('--wbp-a:'))
    assert.match(base, /--wbp-t:\s*var\(--dsw-alias-label-secondary\)/u)
    assert.match(base, /--wbp-t-soft:\s*var\(--dsw-alias-interactive-bg-hover\)/u)
    // None of the five preset blocks may override --wbp-t.
    for (const preset of ['native', 'cool', 'soft', 'strong']) {
      const block = internals.BAR_CSS.match(new RegExp(`\\.wbp-bar\\[data-palette="${preset}"\\][^{]*\\{([\\s\\S]*?)\\}`, 'u'))
      assert.notEqual(block, null, `${preset} block exists`)
      assert.doesNotMatch(block[1], /--wbp-t:/u, `${preset} keeps today neutral`)
    }
  })

  it('renders the custom swatch and four-row editor only when custom is selected', () => {
    const nodesFor = (palette, custom) => {
      const settings = { ...internals.defaultStatusBar(), palette, custom }
      const tree = internals.StatusBarSettings({
        t: (key) => `T:${key}`,
        getSettings: () => settings,
        getPreview: () => false,
        onToggle: () => {},
      })
      return collectNodes(tree)
    }
    const on = nodesFor('custom', CUSTOM)
    const customSwatch = on.find((node) => node.props && node.props.className === 'wbp-swatch' && node.props['data-palette'] === 'custom')
    assert.ok(customSwatch, 'custom swatch is rendered')
    const swatchBody = collectNodes(customSwatch).find((node) => node.props && node.props.className === 'wbp-swatchBody')
    assert.equal(collectNodes(swatchBody).filter((node) => node.type === 'i').length, 4, 'custom swatch shows all four colours')

    const rows = on.filter((node) => node.props && node.props.className === 'wbp-customColorRow')
    assert.equal(rows.length, 4, 'editor has one row per colour')
    const colourInputs = on.filter((node) => node.props && node.props.className === 'wbp-customColor')
    assert.equal(colourInputs.length, 4)
    assert.deepEqual(colourInputs.map((node) => node.props.value), [CUSTOM.awaiting, CUSTOM.unread, CUSTOM.running, CUSTOM.today])
    assert.ok(colourInputs.every((node) => node.props.type === 'color'))
    const hexInputs = on.filter((node) => node.props && node.props.className === 'wbp-customHex')
    assert.equal(hexInputs.length, 4)
    assert.deepEqual(hexInputs.map((node) => node.props.defaultValue), ['#112233', '#445566', '#778899', '#AABBCC'])
    assert.ok(on.some((node) => node.props && node.props.className === 'wbp-customPaletteReset'), 'reset button exists')

    // Switching to a preset hides the editor but keeps the custom editor row
    // count for when custom is selected again (the saved colours live in settings).
    const off = nodesFor('cool', CUSTOM)
    assert.equal(off.filter((node) => node.props && node.props.className === 'wbp-customPalette').length, 0, 'editor hidden on presets')
    assert.equal(off.filter((node) => node.props && node.props.className === 'wbp-customColorRow').length, 0)
  })

  it('writes each colour through onToggle and resets to the starting colours', () => {
    const calls = []
    const settings = { ...internals.defaultStatusBar(), palette: 'custom', custom: CUSTOM }
    const tree = internals.StatusBarSettings({
      t: (key) => `T:${key}`,
      getSettings: () => settings,
      getPreview: () => false,
      onToggle: (key, value) => calls.push([key, value]),
    })
    const nodes = collectNodes(tree)
    const colourInputs = nodes.filter((node) => node.props && node.props.className === 'wbp-customColor')
    colourInputs[0].props.onChange({ target: { value: '#ABCDEF' } })
    assert.equal(calls.length, 1)
    assert.equal(calls[0][0], 'custom', 'written as one custom palette object')
    assert.deepEqual(calls[0][1], { ...CUSTOM, awaiting: '#abcdef', unread: '#445566', running: '#778899', today: '#aabbcc' })

    // Valid hex commits on blur through the same path.
    const hexInputs = nodes.filter((node) => node.props && node.props.className === 'wbp-customHex')
    const validTarget = { value: '#00AA11', attrs: {}, setAttribute(name, value) { this.attrs[name] = value }, blur() {} }
    hexInputs[1].props.onBlur({ target: validTarget })
    assert.equal(calls.length, 2)
    assert.equal(calls[1][0], 'custom')
    assert.equal(calls[1][1].unread, '#00aa11')
    assert.equal(calls[1][1].awaiting, '#112233', 'other keys stay')

    // Invalid hex is flagged and restored to the last committed value, no write.
    const badTarget = { value: 'not-hex', attrs: {}, setAttribute(name, value) { this.attrs[name] = value }, blur() {} }
    hexInputs[0].props.onBlur({ target: badTarget })
    assert.equal(calls.length, 2, 'invalid text never reaches storage')
    assert.equal(badTarget.value, '#112233')
    assert.equal(badTarget.attrs['data-invalid'], 'false')

    // Reset restores the four starting colours.
    const reset = nodes.find((node) => node.props && node.props.className === 'wbp-customPaletteReset')
    reset.props.onClick()
    assert.equal(calls.length, 3)
    assert.equal(calls[2][0], 'custom')
    assert.deepEqual(calls[2][1], internals.defaultCustomPalette())
  })

  it('wires custom colours into the bar, rail and popover styles', () => {
    const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
    assert.match(source, /var customVars = settings\.palette === "custom" \? customPaletteVars\(settings\.custom\) : null;/u)
    assert.match(source, /style: Object\.assign\(\{ left: placement\.left \+ "px", bottom: placement\.bottom \+ "px", width: placement\.width \+ "px" \}, customVars \|\| \{\}\)/, 'popover carries the custom variables')
    assert.ok((source.match(/style: customVars \|\| undefined,/gu) || []).length >= 2, 'rail and wide bar carry the custom variables')
    assert.match(source, /paletteGroup\(settings\.palette, settings\.custom\)/u)
    assert.match(source, /settings\.palette === "custom" \? customPaletteEditor\(settings\.custom\) : null/u)
    assert.ok(internals.zh['palette.custom'] && internals.en['palette.custom'], 'custom palette label exists in both locales')
  })
})

describe('preview sample data', () => {
  it('marks every synthetic id so nothing is mistaken for a real session', () => {
    const snapshot = internals.buildPreviewSnapshot({ ids: [], byId: {} }, { items: [] }, 1_000_000)
    for (const id of snapshot.list.ids) {
      assert.equal(internals.isPreviewId(id), true, `${id} must be a preview id`)
    }
    assert.equal(internals.isPreviewId('a-real-session'), false)
    assert.equal(internals.isPreviewId(''), false)
    assert.equal(internals.isPreviewId(undefined), false)
  })

  it('produces rows for all three attention states', () => {
    const snapshot = internals.buildPreviewSnapshot({ ids: [], byId: {} }, { items: [] }, 1_000_000)
    const view = internals.deriveStatusView({
      list: snapshot.list,
      workspaces: snapshot.workspaces,
      statuses: snapshot.statuses,
      settings: DEFAULTS,
      now: 1_000_000,
    })
    // The point of a preview is showing every chip, including "today".
    assert.ok(view.counts.awaiting >= 1, 'expected at least one waiting session')
    assert.ok(view.counts.unread >= 1, 'expected at least one unread session')
    assert.ok(view.counts.running >= 1, 'expected at least one running session')
    assert.ok(view.counts.today >= 1, 'expected at least one session today')
  })

  it('spreads rows over two groups so the popover grouping is visible', () => {
    const snapshot = internals.buildPreviewSnapshot({ ids: [], byId: {} }, { items: [] }, 1_000_000)
    const view = internals.deriveStatusView({
      list: snapshot.list,
      workspaces: snapshot.workspaces,
      statuses: snapshot.statuses,
      settings: DEFAULTS,
      now: 1_000_000,
    })
    assert.equal(view.groups.length, 2)
    for (const group of view.groups) {
      assert.ok(group.title !== '', 'every preview group carries a title')
      assert.ok(group.rows.length > 0)
    }
  })

  it('borrows real workspace names when the machine has them', () => {
    const snapshot = internals.buildPreviewSnapshot(
      { ids: [], byId: {} },
      { items: [{ workspaceId: 'w1', title: 'goldeneyes', sessionIds: [] }, { workspaceId: 'w2', title: 'scratch', sessionIds: [] }] },
      1_000_000,
    )
    assert.deepEqual(snapshot.workspaces.items.map((item) => item.title), ['goldeneyes', 'scratch'])
  })

  it('falls back to generic names when there are no workspaces', () => {
    const snapshot = internals.buildPreviewSnapshot({ ids: [], byId: {} }, { items: [] }, 1_000_000)
    for (const item of snapshot.workspaces.items) {
      assert.match(item.title, /示例工作区/u)
    }
  })

  it('ranks a preview bar as "waiting" so the strong tone is what you see', () => {
    const snapshot = internals.buildPreviewSnapshot({ ids: [], byId: {} }, { items: [] }, 1_000_000)
    const view = internals.deriveStatusView({
      list: snapshot.list,
      workspaces: snapshot.workspaces,
      statuses: snapshot.statuses,
      settings: { ...DEFAULTS, today: true },
      now: 1_000_000,
    })
    assert.equal(internals.barTone(view.counts, { ...DEFAULTS, today: true }), 'awaiting')
  })

  it('never invents a failed row from preview data', () => {
    // Failures are the one state preview data must not fake: a real failure
    // has to be distinguishable from the synthetic samples.
    const snapshot = internals.buildPreviewSnapshot({ ids: [], byId: {} }, { items: [] }, 1_000_000)
    const view = internals.deriveStatusView({
      list: snapshot.list,
      workspaces: snapshot.workspaces,
      statuses: snapshot.statuses,
      settings: DEFAULTS,
      now: 1_000_000,
    })
    assert.equal(view.counts.failed, 0)
  })
})

describe('real data outranks the preview', () => {
  /**
   * Build live counts from one synthetic-but-real session.
   * @param {object} status - its status entry.
   * @param {object} [summary] - overrides.
   * @returns {object} derived counts.
   */
  function countsFor(status, summary = {}) {
    const now = 1_700_000_000_000
    const list = {
      ids: ['real'],
      byId: { real: { id: 'real', title: 'Real', blank: false, running: false, updatedAt: now - 60_000, ...summary } },
      phase: 'ready',
    }
    const view = internals.deriveStatusView({
      list,
      workspaces: { items: [{ workspaceId: 'w', title: 'W', sessionIds: ['real'] }], archivedSessionIds: [] },
      statuses: new Map([['real', status]]),
      settings: DEFAULTS,
      now,
    })
    return view.counts
  }

  it('treats a waiting session as reason to leave preview', () => {
    assert.equal(
      internals.hasRealAttention(countsFor({ running: false, completionUnread: false, pendingInteraction: { kind: 'approval' } })),
      true,
    )
  })

  it('treats an unread or running session as reason to leave preview', () => {
    assert.equal(internals.hasRealAttention(countsFor({ running: false, completionUnread: true, pendingInteraction: undefined })), true)
    assert.equal(internals.hasRealAttention(countsFor({ running: true, completionUnread: false, pendingInteraction: undefined })), true)
  })

  it('treats a failed session as reason to leave preview', () => {
    assert.equal(
      internals.hasRealAttention(countsFor({ running: false, completionUnread: true, completionFailed: true, pendingInteraction: undefined })),
      true,
    )
  })

  it('stays quiet for an idle session so a preview is still usable', () => {
    assert.equal(internals.hasRealAttention(countsFor({ running: false, completionUnread: false, pendingInteraction: undefined })), false)
  })

  it('ignores the "today" count, which is almost always non-zero', () => {
    // "Today" counts every session touched since midnight: if it ended previews,
    // the preview would never survive a working day.
    const counts = { awaiting: 0, unread: 0, running: 0, today: 42 }
    assert.equal(internals.hasRealAttention(counts), false)
    assert.equal(internals.hasRealAttention({ ...counts, awaiting: 1 }), true)
  })

  it('tolerates missing or malformed counts', () => {
    assert.equal(internals.hasRealAttention(null), false)
    assert.equal(internals.hasRealAttention(undefined), false)
    assert.equal(internals.hasRealAttention('nope'), false)
    assert.equal(internals.hasRealAttention({}), false)
  })

  it('never lets a sample id reach the host opener', () => {
    // The bar routes a row click through openSession; a preview row must be
    // recognised first, or the host is asked to open an id it cannot know.
    const snapshot = internals.buildPreviewSnapshot({ ids: [], byId: {} }, { items: [] }, 1_000_000)
    for (const id of snapshot.list.ids) {
      assert.equal(internals.isPreviewId(id), true)
    }
    assert.equal(internals.isPreviewId('real'), false)
  })
})

describe('status view follows the host completion flags', () => {
  /**
   * Derive a view for one session with controllable host status.
   * @param {object} options - scenario knobs.
   * @returns {object} the derived view.
   */
  function viewFor(options) {
    const now = options.now ?? 1_700_000_000_000
    const summary = summaryOf(options.id ?? 'a', {
      updatedAt: options.updatedAt ?? now - 60_000,
      retainedBy: { mainView: options.current === true ? 1 : 0 },
      ...(options.extra ?? {}),
    })
    return internals.deriveStatusView({
      list: listOf([summary]),
      workspaces: { items: [{ workspaceId: 'w', title: 'W', sessionIds: [summary.id] }] },
      statuses: new Map([[summary.id, options.status ?? statusOf()]]),
      settings: DEFAULTS,
      now,
    })
  }

  it('marks the open session as current without attaching local unread state', () => {
    const view = viewFor({ current: true, updatedAt: 1_700_000_000_000, extra: { seen: { a: 1 } } })
    assert.equal(view.currentId, 'a')
    assert.equal(view.counts.unread, 0)
  })

  it('counts a background unread reminder only when the host flags it', () => {
    assert.equal(viewFor({ current: false, updatedAt: 1_700_000_000_000 }).counts.unread, 0)
    assert.equal(viewFor({ current: false, status: statusOf({ completionUnread: true }) }).counts.unread, 1)
  })

  it('clears the reminder when the host marks the session read', () => {
    const before = viewFor({ current: false, status: statusOf({ completionUnread: true }) })
    const after = viewFor({ current: false, status: statusOf({ completionUnread: false }) })
    assert.equal(before.counts.unread, 1)
    assert.equal(after.counts.unread, 0)
  })

  it('never lets a legacy seen stamp suppress a real pending interaction', () => {
    const view = viewFor({
      current: true,
      extra: { seen: { a: 1_700_000_000_000 } },
      status: statusOf({ pendingInteraction: { kind: 'question' } }),
    })
    assert.equal(view.counts.awaiting, 1)
  })

  it('never lets a legacy seen stamp suppress a running session', () => {
    const view = viewFor({
      current: true,
      extra: { seen: { a: 1_700_000_000_000 } },
      status: statusOf({ running: true }),
    })
    assert.equal(view.counts.running, 1)
  })
})


// == Settings tabs ========================================================

describe('settings tabs', () => {
  it('splits the page into appearance and local-file tabs', () => {
    // The settings shell gives a section one page and no sub-navigation, so a
    // plugin that grows a second topic has to draw its own. Without the split
    // both topics shared one column and neither was findable.
    const css = internals.BAR_CSS
    assert.match(css, /\.wbp-tabs\s*\{/u, 'a tab strip exists')
    assert.match(css, /\.wbp-tab\[data-on="true"\]/u, 'the active tab is styled')
    assert.match(css, /\.wbp-panel\s*\{/u, 'panels are their own container')
    // A tab is navigation, not a value picker: it must not reuse the segmented
    // control the style pickers use.
    assert.doesNotMatch(css, /\.wbp-tabs\s+[^{]*\.wbp-seg/u, 'the strip is not the segmented control')
  })

  it('names all three tabs in every locale', () => {
    for (const dict of [internals.zh, internals.en]) {
      assert.equal(typeof dict.tabAppearance, 'string')
      assert.equal(typeof dict.tabFiles, 'string')
      assert.equal(typeof dict.tabSidebar, 'string')
      assert.ok(dict.tabAppearance.length > 0)
      assert.ok(dict.tabFiles.length > 0)
      assert.ok(dict.tabSidebar.length > 0)
    }
    assert.equal(internals.zh.tabFiles, '本地文件链接')
    assert.equal(internals.en.tabFiles, 'Local file links')
    assert.equal(internals.zh.tabSidebar, '右侧边栏')
    assert.equal(internals.en.tabSidebar, 'Right sidebar')
  })

  it('does not repeat the tab title as the first group heading', () => {
    // The tab strip sits directly above the first section heading. When both read
    // "外观样式" / "Appearance" the page looks like it lost its first heading.
    // The tab names the capability (会话状态条 / Status bar); the group names the
    // look (样式 / Style).
    assert.notEqual(internals.zh.tabAppearance, internals.zh.settingStyle, 'zh tab and group titles differ')
    assert.notEqual(internals.en.tabAppearance, internals.en.settingStyle, 'en tab and group titles differ')
    assert.equal(internals.zh.tabAppearance, '会话状态条')
    assert.equal(internals.zh.settingStyle, '样式')
    assert.equal(internals.en.tabAppearance, 'Status bar')
    assert.equal(internals.en.settingStyle, 'Style')
  })

  it("explains both halves of the local-file switch, and that it is immediate", () => {
    // One switch crosses two processes: the browser takeover of clicks and the
    // Host-side skill that teaches the model the link format. A hint that only
    // talked about dead clicks left the reader unable to predict why the agent
    // stops writing clickable paths — and 0.9.8's text still promised a restart
    // after 0.9.9 had made the switch live.
    for (const dict of [internals.zh, internals.en]) {
      assert.match(dict.openModeEnabledHint, /local-file-links/u, 'names the skill')
      assert.match(dict.openModeEnabledHint, /file:\/\/\//u, 'and the link form it teaches')
    }
    assert.match(internals.zh.openModeEnabledHint, /右键/u, 'right-click behaviour is still stated')
    assert.match(internals.zh.openModeEnabledHint, /下一轮/u, 'says when it takes effect')
    assert.match(internals.zh.openModeEnabledHint, /不需要重启/u, 'and that no restart is needed')
    assert.match(internals.en.openModeEnabledHint, /next turn/iu, 'same promise in English')
    assert.match(internals.en.openModeEnabledHint, /no restart/iu)
    // The off-state note repeats it where the eye lands right after switching off.
    assert.match(internals.zh.openModeOff, /local-file-links/u)
    assert.match(internals.en.openModeOff, /local-file-links/u)
  })
})


describe('settings inject surface', () => {

  it('injects every handler the settings panel calls', () => {
    // A handler the panel calls but the registration does not inject is
    // undefined at the call site, and the panel degrades to a control that
    // looks responsive and changes nothing. That is exactly how the local-file
    // dropdowns shipped: getOpenMode and onOpenMode were wired into the
    // component but never into the inject factory, so every commit returned
    // early and no value was ever written.
    const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
    const reg = source.indexOf('id: "workbench-plus"')
    assert.ok(reg !== -1, 'the settings section is registered')
    const segment = source.slice(reg, reg + 900)
    for (const key of [
      't:',
      'getSettings:',
      'subscribe:',
      'onToggle:',
      'getPreview:',
      'setPreview:',
      'subscribePreview:',
      'getOpenMode:',
      'onOpenMode:',
      'getDockEnabled:',
      'getShellEnabled:',
      'getHostSync:',
    ]) {
      assert.ok(segment.includes(key), 'the inject factory must supply ' + key)
    }
  })
})

describe('Host sync feedback', () => {
  it('maps every Host-sync phase to its own copy key', () => {
    assert.equal(internals.hostSyncCopyKey({ phase: 'loading' }), 'hostSyncReading')
    assert.equal(internals.hostSyncCopyKey({ phase: 'pending' }), 'hostSyncPending')
    assert.equal(internals.hostSyncCopyKey({ phase: 'unavailable' }), 'hostSyncUnavailable')
    assert.equal(internals.hostSyncCopyKey({ phase: 'readonly' }), 'hostSyncReadOnly')
    assert.equal(internals.hostSyncCopyKey({ phase: 'failed', error: 'refused' }), 'hostSyncRefused')
    assert.equal(internals.hostSyncCopyKey({ phase: 'failed', error: 'transport' }), 'hostSyncTransport')
    assert.equal(internals.hostSyncCopyKey({ phase: 'ready', error: null }), null)
    assert.equal(internals.hostSyncCopyKey(null), null)
  })

  it('renders failures as alerts with a retry action and progress as a status', () => {
    const retried = []
    const failed = internals.hostSyncFeedback((key) => `T:${key}`, { phase: 'failed', error: 'refused' }, () => retried.push('retry'))
    assert.equal(failed.props.role, 'alert')
    assert.equal(failed.props['data-phase'], 'failed')
    const failedNodes = collectNodes(failed)
    assert.ok(failedNodes.some((node) => node.props.className === 'wbp-hostSyncText' && node.children[0] === 'T:hostSyncRefused'))
    const retry = failedNodes.find((node) => node.type === 'button' && node.props.className === 'wbp-hostRetry')
    assert.ok(retry, 'the failed message carries a retry button')
    retry.props.onClick()
    assert.deepEqual(retried, ['retry'])

    const pending = internals.hostSyncFeedback((key) => `T:${key}`, { phase: 'pending', error: null }, () => retried.push('retry'))
    assert.equal(pending.props.role, 'status')
    assert.equal(pending.props['data-phase'], 'pending')
    assert.equal(collectNodes(pending).some((node) => node.type === 'button'), false)
    assert.equal(internals.hostSyncFeedback((key) => key, { phase: 'ready', error: null }, () => {}), null)
  })

  it('reads Host-sync state without requiring the new getter from old callers', () => {
    assert.deepEqual(internals.readHostSync({ getHostSync: () => ({ phase: 'failed', error: 'transport' }) }, 'shellEnabled'), {
      phase: 'failed',
      error: 'transport',
    })
    assert.deepEqual(internals.readHostSync({}, 'shellEnabled'), { phase: 'ready', error: null })
    assert.deepEqual(internals.readHostSync({ getHostSync() { throw new Error('gone') } }, 'shellEnabled'), { phase: 'ready', error: null })
  })
})

describe('local-file settings state', () => {
  it('holds the open-mode preference in state and subscribes to changes', () => {
    // Reading getOpenMode() on every render is not enough: committing a value
    // does not re-render the component, so the dropdown snapped back and every
    // choice looked ignored. The component must hold state and refresh it from
    // the settings subscription — the same shape StatusBarSettings uses.
    const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
    const start = source.indexOf('function LocalFileSettings(props)')
    assert.ok(start !== -1, 'LocalFileSettings exists')
    const end = source.indexOf('function StatusBarGlyph', start)
    const body = source.slice(start, end === -1 ? undefined : end)

    assert.match(body, /React\.useState\(read\)/u, 'the preference lives in state')
    assert.match(body, /React\.useEffect\(/u, 'and is refreshed from a subscription')
    assert.match(body, /props\.subscribe/u, 'through the settings subscription')
    assert.match(body, /setMode\(read\(\)\)/u, 're-reading the stored value after a commit')
  })

  it('passes the subscription down from the settings page', () => {
    const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
    const mount = source.indexOf('React.createElement(LocalFileSettings')
    assert.ok(mount !== -1, 'the panel mounts the component')
    const slice = source.slice(mount, mount + 320)
    assert.match(slice, /subscribe: props\.subscribe/u, 'subscribe is threaded through')
    assert.match(slice, /getOpenMode: props\.getOpenMode/u)
    assert.match(slice, /onOpenMode: props\.onOpenMode/u)
    assert.match(slice, /getHostSync: props\.getHostSync/u)
  })

  it('shows Host-sync pending on the local-file master switch while keeping its other controls', () => {
    const tree = internals.LocalFileSettings({
      t: (key) => `T:${key}`,
      getOpenMode: () => ({ ...internals.defaultOpenMode(), enabled: true }),
      onOpenMode: () => true,
      getHostSync: (field) => field === 'linkEnabled' ? { phase: 'pending', error: null } : { phase: 'ready', error: null },
      subscribe: () => () => {},
    })
    const nodes = collectNodes(tree)
    const switches = nodes.filter((node) => node.type === 'button' && node.props.role === 'switch')
    assert.equal(switches.length, 1)
    assert.equal(switches[0].props.disabled, true)
    assert.equal(switches[0].props['aria-busy'], 'true')
    assert.equal(switches[0].props['data-disabled'], 'true')
    const notice = nodes.find((node) => node.props.className === 'wbp-hostSync')
    assert.equal(notice.props.role, 'status')
    assert.equal(notice.props['data-phase'], 'pending')
    assert.equal(nodes.some((node) => node.props.className === 'wbp-hostSyncText' && node.children[0] === 'T:hostSyncPending'), true)
  })
})

describe('right-sidebar feature switches', () => {
  /** Flatten the fake React element tree into a list of element nodes. */
  function collect(node, out = []) {
    if (Array.isArray(node)) {
      for (const child of node) collect(child, out)
      return out
    }
    if (node === null || node === undefined || typeof node !== 'object') return out
    out.push(node)
    if (node.children !== undefined) collect(node.children, out)
    return out
  }

  it('renders the docking and terminal switches from the injected state and writes through onToggle', () => {
    const calls = []
    const tree = internals.SidebarSettings({
      t: (key) => `T:${key}`,
      getDockEnabled: () => true,
      getShellEnabled: () => false,
      subscribe: () => () => {},
      onToggle: (key, value) => calls.push([key, value]),
    })
    const nodes = collect(tree)
    const buttons = nodes.filter((node) => node.type === 'button' && node.props.role === 'switch')
    assert.equal(buttons.length, 2, 'two independent switches')
    assert.equal(buttons[0].props['aria-label'], 'T:sidebarDockEnabled')
    assert.equal(buttons[0].props['aria-checked'], 'true')
    assert.equal(buttons[1].props['aria-label'], 'T:sidebarShellEnabled')
    assert.equal(buttons[1].props['aria-checked'], 'false')

    // Each switch writes only its own top-level feature key: the dock switch
    // must not touch the shell flag and vice versa.
    buttons[0].props.onClick()
    assert.deepEqual(calls, [['dockEnabled', false]])
    buttons[1].props.onClick()
    assert.deepEqual(calls, [['dockEnabled', false], ['shellEnabled', true]])

    const labels = nodes
      .filter((node) => node.type === 'span' && node.props.className === 'wbp-settingLabel')
      .map((node) => node.children[0])
    assert.deepEqual(labels, ['T:sidebarDockEnabled', 'T:sidebarShellEnabled'])
    const titles = nodes
      .filter((node) => node.type === 'div' && node.props.className === 'wbp-sectionTitle')
      .map((node) => node.children[0])
    assert.deepEqual(titles, ['T:sidebarDockSection', 'T:sidebarTerminalSection'])
  })

  it('wires the third tab and both feature getters into the settings page', () => {
    const source = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')
    assert.match(source, /tabOf\("appearance", "tabAppearance"\),\s*tabOf\("files", "tabFiles"\),\s*tabOf\("sidebar", "tabSidebar"\)/u, 'three tabs in the strip')
    assert.match(source, /activeTab === "sidebar" \? sidebarPanel/u, 'the third tab renders its panel')
    const mount = source.indexOf('React.createElement(SidebarSettings')
    assert.ok(mount !== -1, 'the page mounts SidebarSettings')
    const slice = source.slice(mount, mount + 420)
    assert.match(slice, /getDockEnabled: props\.getDockEnabled/u)
    assert.match(slice, /getShellEnabled: props\.getShellEnabled/u)
    assert.match(slice, /getHostSync: props\.getHostSync/u)
    assert.match(slice, /subscribe: props\.subscribe/u)
    assert.match(slice, /onToggle: props\.onToggle/u)
    // The settings registration supplies both getters; without them the panel
    // would always render the defaults and never reflect a stored choice.
    const reg = source.indexOf('id: "workbench-plus"')
    const segment = source.slice(reg, reg + 950)
    assert.match(segment, /getDockEnabled: getDockEnabled/u)
    assert.match(segment, /getShellEnabled: getShellEnabled/u)
    assert.match(segment, /getHostSync: getHostSync/u)
  })

  it('shows Host-sync progress and a retryable refusal on the terminal switch', () => {
    const baseProps = {
      t: (key) => `T:${key}`,
      getDockEnabled: () => true,
      getShellEnabled: () => true,
      subscribe: () => () => {},
      onToggle: () => {},
    }
    const hostState = (field, phase) => field === 'shellEnabled' ? { phase, error: phase === 'failed' ? 'refused' : null } : { phase: 'ready', error: null }

    const pending = collect(internals.SidebarSettings({
      ...baseProps,
      getHostSync: (field) => hostState(field, 'pending'),
    }))
    const pendingSwitches = pending.filter((node) => node.type === 'button' && node.props.role === 'switch')
    assert.equal(pendingSwitches[1].props.disabled, true, 'pending disables the terminal switch')
    assert.equal(pendingSwitches[1].props['aria-busy'], 'true')
    assert.equal(pendingSwitches[1].props['data-disabled'], 'true')
    const pendingNotice = pending.find((node) => node.props.className === 'wbp-hostSync')
    assert.equal(pendingNotice.props.role, 'status')
    assert.equal(pendingNotice.props['data-phase'], 'pending')

    const calls = []
    const failed = collect(internals.SidebarSettings({
      ...baseProps,
      onToggle: (key, value) => calls.push([key, value]),
      getHostSync: (field) => hostState(field, 'failed'),
    }))
    const failedSwitches = failed.filter((node) => node.type === 'button' && node.props.role === 'switch')
    assert.equal(failedSwitches[1].props.disabled, false, 'a refusal can be retried from the switch row')
    const failedNotice = failed.find((node) => node.props.className === 'wbp-hostSync')
    assert.equal(failedNotice.props.role, 'alert')
    assert.equal(failedNotice.props['data-phase'], 'failed')
    const retry = failed.find((node) => node.type === 'button' && node.props.className === 'wbp-hostRetry')
    assert.ok(retry, 'the failed row offers a retry button')
    retry.props.onClick()
    assert.deepEqual(calls, [['shellEnabled', false]], 'retry asks for the value that failed')
  })

  it('keeps both switch labels and hints short and scoped to this plugin', () => {
    assert.equal(internals.zh.sidebarDockSection, '停靠')
    assert.equal(internals.zh.sidebarTerminalSection, '终端')
    assert.equal(internals.zh.sidebarDockEnabled, '启用底部停靠')
    assert.equal(internals.zh.sidebarDockEnabledHint, '关闭后不再将面板停靠到底部。')
    assert.equal(internals.zh.sidebarShellEnabled, '启用终端自动识别')
    assert.equal(internals.zh.sidebarShellEnabledHint, '关闭后本插件不再向「新建终端」补充 Shell。')
    assert.equal(internals.en.sidebarDockEnabled, 'Enable bottom docking')
    assert.equal(internals.en.sidebarShellEnabled, 'Enable terminal auto-detection')
    assert.match(internals.zh.sidebarShellEnabledHint, /本插件/u, 'the terminal hint speaks for this plugin only')
    assert.match(internals.zh.sidebarDockEnabledHint, /面板/u)
  })
})
