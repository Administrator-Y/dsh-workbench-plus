/*
 * In-page assertions for scripts/ui-layout-check.mjs.
 *
 * Runs inside headless Chrome against the generated harness. Returns
 * { checks: [{ name, ok, detail }], metrics: {...} }; the Node runner prints
 * the report and exits non-zero when any check fails. It uses only browser
 * APIs (getBoundingClientRect / getComputedStyle), no libraries.
 */
;(function () {
  'use strict'

  var results = []
  var metrics = {}
  var EPS = 0.75

  function check(name, ok, detail) {
    results.push({ name: name, ok: !!ok, detail: ok ? '' : String(detail === undefined ? '' : detail) })
  }
  function rect(el) {
    var r = el.getBoundingClientRect()
    return {
      left: Math.round(r.left * 100) / 100,
      top: Math.round(r.top * 100) / 100,
      right: Math.round(r.right * 100) / 100,
      bottom: Math.round(r.bottom * 100) / 100,
      width: Math.round(r.width * 100) / 100,
      height: Math.round(r.height * 100) / 100,
    }
  }
  function shows(value) { return JSON.stringify(value) }
  function overlaps(a, b) {
    return a.left < b.right - EPS && b.left < a.right - EPS && a.top < b.bottom - EPS && b.top < a.bottom - EPS
  }
  function rowCount(chips) {
    var tops = []
    chips.forEach(function (chip) {
      var top = rect(chip).top
      if (!tops.some(function (seen) { return Math.abs(seen - top) < 1 })) tops.push(top)
    })
    return tops.length
  }
  function styleOf(root, selector) {
    var el = root.querySelector(selector)
    return el === null ? null : window.getComputedStyle(el)
  }
  function px(value) { return parseFloat(value) }
  function within(inner, outer, slack) {
    var s = slack === undefined ? 1 : slack
    return inner.left >= outer.left - s && inner.right <= outer.right + s
  }

  /* ── wide footer: the regression from 0.9.20 ─────────────────────────── */

  function checkWideFooter(id, options) {
    var glyph = options.glyph === true
    var root = document.getElementById(id)
    var sidebar = root.querySelector('.sidebar')
    var footer = root.querySelector('.footerActions')
    var outlet = root.querySelector('[data-slot="sidebar.footer.action"]')
    var remote = root.querySelector('.dshRemoteSidebarEntry')
    var remoteLabel = root.querySelector('.dshRemoteSidebarLabel')
    var arena = root.querySelector('.arena-dock-entry')
    var arenaLabel = root.querySelector('.arena-dock-label')
    var bar = root.querySelector('.wbp-bar')
    var chipsBox = root.querySelector('.wbp-chips')
    var chips = Array.prototype.slice.call(root.querySelectorAll('.wbp-chip'))
    var settings = root.querySelector('.settingsArea')
    var card = root.querySelector('.cm-sidebar-card')

    var outletStyle = window.getComputedStyle(outlet)
    var footerStyle = window.getComputedStyle(footer)
    var sidebarRect = rect(sidebar)
    var footerRect = rect(footer)
    var barRect = rect(bar)
    var remoteRect = rect(remote)
    var arenaRect = rect(arena)
    var arenaLabelRect = rect(arenaLabel)
    var remoteLabelRect = rect(remoteLabel)
    var chipsBoxRect = rect(chipsBox)
    var settingsRect = rect(settings)
    var cardRect = card === null ? null : rect(card)
    var chipRects = chips.map(rect)
    var chipRows = rowCount(chips)

    metrics[id] = {
      outlet: { display: outletStyle.display, flexWrap: outletStyle.flexWrap, flexDirection: outletStyle.flexDirection },
      footer: { width: footerRect.width, height: footerRect.height, flexWrap: footerStyle.flexWrap, display: footerStyle.display },
      bar: barRect,
      chipsBox: chipsBoxRect,
      chipRows: chipRows,
      chips: chipRects,
      remote: remoteRect,
      remoteLabel: remoteLabelRect,
      arena: arenaRect,
      arenaLabel: { clientWidth: arenaLabel.clientWidth, scrollWidth: arenaLabel.scrollWidth },
      card: cardRect,
      settings: settingsRect,
      sidebar: sidebarRect,
    }

    check(id + ': outlet is a wrapping flex row', outletStyle.display === 'flex' && outletStyle.flexWrap === 'wrap',
      shows({ display: outletStyle.display, flexWrap: outletStyle.flexWrap, flexDirection: outletStyle.flexDirection }))
    check(id + ': first-party .footerActions remains its own flex row', footerStyle.display === 'flex',
      shows({ display: footerStyle.display, flexWrap: footerStyle.flexWrap }))
    check(id + ': status bar takes the full footer row', barRect.width >= footerRect.width - 2,
      shows({ barWidth: barRect.width, footerWidth: footerRect.width }))
    check(id + ': status bar stays inside the footer horizontally', within(barRect, footerRect, 2),
      shows({ bar: barRect, footer: footerRect }))
    check(id + ': chips container uses the bar width', chipsBoxRect.width >= footerRect.width - 36,
      shows({ chipsBoxWidth: chipsBoxRect.width, footerWidth: footerRect.width, barWidth: barRect.width }))
    check(id + ': every chip is laid out inside its chips row', chips.length === 5 && chipRects.every(function (chip) {
      return within(chip, chipsBoxRect, 1) && chip.width > 0 && chip.height > 0
    }), shows({ chips: chipRects, chipsBox: chipsBoxRect }))
    check(id + (glyph ? ': glyph chips stay on one row' : ': filled chips wrap inside the bar, not vertically in a squeezed strip'),
      chipRows >= 1 && chipRows <= (glyph ? 1 : 2), shows({ rows: chipRows, chips: chipRects }))
    check(id + ': status bar is on its own row below Remote / arena',
      barRect.top >= Math.max(remoteRect.bottom, arenaRect.bottom) - 1,
      shows({ bar: barRect, remote: remoteRect, arena: arenaRect }))
    check(id + ': Remote keeps its text label (not collapsed to a 36px icon)', remoteRect.width > 60 && remoteLabelRect.width > 20,
      shows({ remote: remoteRect, remoteLabel: remoteLabelRect }))
    check(id + ': arena keeps its full label (not truncated into a narrow seat)',
      arenaRect.width >= 100 && arenaLabelRect.width > 30 && arenaLabel.scrollWidth <= arenaLabel.clientWidth + 1,
      shows({ arena: arenaRect, label: arenaLabelRect, clientWidth: arenaLabel.clientWidth, scrollWidth: arenaLabel.scrollWidth }))
    check(id + ': footer layout keeps a sane height', footerRect.height <= (card === null ? 170 : 280),
      shows({ footerHeight: footerRect.height, bar: barRect, card: cardRect }))
    check(id + ': settings row sits below the footer actions', settingsRect.top >= footerRect.bottom - 1,
      shows({ settings: settingsRect, footer: footerRect }))
    check(id + ': every footer element is inside the sidebar', [remoteRect, arenaRect, barRect].every(function (item) {
      return within(item, sidebarRect, 2)
    }) && settingsRect.right <= sidebarRect.right + 2 && settingsRect.left >= sidebarRect.left - 2,
      shows({ sidebar: sidebarRect, remote: remoteRect, arena: arenaRect, bar: barRect, settings: settingsRect }))

    var entries = [{ name: 'remote', rect: remoteRect }, { name: 'arena', rect: arenaRect }, { name: 'bar', rect: barRect }]
    if (card !== null) entries.unshift({ name: 'cost-meter card', rect: cardRect })
    var collisions = []
    for (var i = 0; i < entries.length; i += 1) {
      for (var j = i + 1; j < entries.length; j += 1) {
        if (overlaps(entries[i].rect, entries[j].rect)) collisions.push(entries[i].name + '+' + entries[j].name)
      }
    }
    check(id + ': footer entries do not overlap', collisions.length === 0, 'overlap: ' + collisions.join(', ') + ' ' + shows(entries))
    check(id + ': settings row does not overlap the footer entries', entries.every(function (entry) {
      return !overlaps(entry.rect, settingsRect)
    }), 'settings: ' + shows(settingsRect))

    if (options.costMeter === true) {
      check(id + ': cost-meter card is present and keeps full width', card !== null && cardRect.width >= footerRect.width - 2,
        shows({ card: cardRect, footerWidth: footerRect.width }))
      check(id + ': status bar follows every earlier footer row, including cost-meter',
        barRect.top >= Math.max(cardRect.bottom, remoteRect.bottom, arenaRect.bottom) - 1,
        shows({ barTop: barRect.top, cardBottom: cardRect.bottom, remoteBottom: remoteRect.bottom, arenaBottom: arenaRect.bottom }))
    }

    // Style-specific chip content: the filled look shows labels; glyph hides the
    // label and paints only the stock 10px dot / 14px spinner plus the number.
    var barStyle = bar.getAttribute('data-style')
    check(id + ': bar carries the requested data-style', barStyle === (glyph ? 'glyph' : 'filled'), shows({ style: barStyle }))
    var labelEls = Array.prototype.slice.call(root.querySelectorAll('.wbp-chipLabel'))
    if (glyph) {
      check(id + ': glyph labels are visually hidden', labelEls.length === 5 && labelEls.every(function (label) {
        return window.getComputedStyle(label).display === 'none'
      }), shows(labelEls.map(function (label) { return window.getComputedStyle(label).display })))
      var glyphWidths = Array.prototype.slice.call(root.querySelectorAll('.wbp-glyph')).map(function (glyphEl) {
        return px(window.getComputedStyle(glyphEl).width)
      })
      check(id + ': glyph marks keep their 10px / 14px stock sizes',
        glyphWidths.length === 5 && glyphWidths[0] === 10 && glyphWidths[1] === 10 && glyphWidths[2] === 10 && glyphWidths[3] === 14 && glyphWidths[4] === 10,
        shows(glyphWidths))
    } else {
      check(id + ': filled labels are visible and take space', labelEls.length === 5 && labelEls.every(function (label) {
        return window.getComputedStyle(label).display !== 'none' && rect(label).width > 0
      }), shows(labelEls.map(function (label) { return { display: window.getComputedStyle(label).display, width: rect(label).width } })))
    }
  }

  function checkCollapsedRail() {
    var root = document.getElementById('footer-collapsed')
    var sidebar = root.querySelector('.sidebar')
    var footer = root.querySelector('.footerActions')
    var outlet = root.querySelector('[data-slot="sidebar.footer.action"]')
    var rail = root.querySelector('.wbp-rail')
    var button = root.querySelector('.wbp-railButton')
    var settings = root.querySelector('.settingsArea')
    var outletStyle = window.getComputedStyle(outlet)
    var footerStyle = window.getComputedStyle(footer)
    var sidebarRect = rect(sidebar)
    var footerRect = rect(footer)
    var railRect = rail === null ? null : rect(rail)
    var buttonRect = button === null ? null : rect(button)
    var settingsRect = rect(settings)

    metrics['footer-collapsed'] = {
      outlet: { display: outletStyle.display, flexWrap: outletStyle.flexWrap },
      footer: { display: footerStyle.display, justifyContent: footerStyle.justifyContent, width: footerRect.width },
      rail: railRect,
      button: buttonRect,
      settings: settingsRect,
      sidebar: sidebarRect,
    }

    check('footer-collapsed: guarded :has() rule does not turn the outlet into a flex box',
      outletStyle.display === 'contents' && outletStyle.flexWrap !== 'wrap',
      shows({ display: outletStyle.display, flexWrap: outletStyle.flexWrap }))
    check('footer-collapsed: no wide bar is rendered', rail !== null && root.querySelector('.wbp-bar') === null,
      shows({ rail: rail !== null, wideBars: root.querySelectorAll('.wbp-bar').length }))
    check('footer-collapsed: first-party centering row is kept',
      footerStyle.display === 'flex' && footerStyle.justifyContent === 'center',
      shows({ display: footerStyle.display, justifyContent: footerStyle.justifyContent }))
    check('footer-collapsed: rail button keeps its 32px target', buttonRect !== null && buttonRect.width === 32 && buttonRect.height === 32,
      shows(buttonRect))
    check('footer-collapsed: rail is horizontally centred in the collapsed sidebar',
      railRect !== null && Math.abs((railRect.left + railRect.right) / 2 - (sidebarRect.left + sidebarRect.right) / 2) <= 2,
      shows({ rail: railRect, sidebar: sidebarRect }))
    check('footer-collapsed: rail and settings stay inside the sidebar',
      railRect !== null && within(railRect, sidebarRect, 2) && settingsRect.top >= footerRect.bottom - 1 && within(settingsRect, sidebarRect, 2),
      shows({ rail: railRect, footer: footerRect, settings: settingsRect, sidebar: sidebarRect }))
  }

  /* ── palette and popover styles (the regression from 0.9.19) ────────── */

  var COLORS = {
    warn: 'rgb(245, 158, 11)',
    success: 'rgb(16, 185, 129)',
    business: 'rgb(37, 99, 235)',
    done: 'rgb(124, 58, 237)',
    tertiary: 'rgb(143, 149, 158)',
    secondary: 'rgb(92, 99, 112)',
    idle: 'rgb(212, 212, 212)',
    error: 'rgb(239, 68, 68)',
  }
  var PALETTES = {
    native: { warning: COLORS.warn, ongoing: COLORS.tertiary, done: COLORS.success, idle: COLORS.idle },
    default: { warning: COLORS.warn, ongoing: COLORS.business, done: COLORS.done, idle: COLORS.idle },
    cool: { warning: 'rgb(234, 88, 12)', ongoing: 'rgb(14, 165, 233)', done: 'rgb(99, 102, 241)', idle: COLORS.idle },
    soft: { warning: 'rgb(180, 130, 60)', ongoing: 'rgb(90, 120, 170)', done: 'rgb(120, 100, 180)', idle: COLORS.idle },
    strong: { warning: 'rgb(217, 119, 6)', ongoing: 'rgb(37, 99, 235)', done: 'rgb(109, 40, 217)', idle: COLORS.idle },
  }
  var CUSTOM = {
    warning: 'rgb(14, 165, 233)',
    ongoing: 'rgb(249, 115, 22)',
    done: 'rgb(22, 163, 74)',
    today: 'rgb(168, 85, 247)',
    idle: COLORS.idle,
    error: COLORS.error,
  }

  function checkPalettes() {
    var paletteMetrics = {}
    Object.keys(PALETTES).forEach(function (palette) {
      var expected = PALETTES[palette]
      var pop = document.getElementById('pop-' + palette + '-filled')
      var measured = {}
      ;['warning', 'ongoing', 'done', 'error', 'idle'].forEach(function (dot) {
        var el = pop.querySelector('.wbp-dot[data-dot="' + dot + '"]')
        measured[dot] = window.getComputedStyle(el).backgroundColor
        var dotExpected = dot === 'error' ? COLORS.error : expected[dot]
        check('palette ' + palette + ': popover ' + dot + ' row marker uses its palette colour',
          measured[dot] === dotExpected, shows({ got: measured[dot], expected: dotExpected }))
      })

      var bar = document.querySelector('#palette-bar-' + palette + ' .wbp-bar')
      var chipMetrics = {
        awaitingCount: window.getComputedStyle(bar.querySelector('.wbp-chip[data-chip="awaiting"] .wbp-chipCount')).color,
        unread: window.getComputedStyle(bar.querySelector('.wbp-chip[data-chip="unread"]')).color,
        running: window.getComputedStyle(bar.querySelector('.wbp-chip[data-chip="running"]')).color,
        today: window.getComputedStyle(bar.querySelector('.wbp-chip[data-chip="today"]')).color,
        failed: window.getComputedStyle(bar.querySelector('.wbp-chip[data-chip="failed"]')).color,
      }
      measured.chips = chipMetrics
      check('palette ' + palette + ': awaiting chip count is the palette warn colour',
        chipMetrics.awaitingCount === expected.warning, shows({ got: chipMetrics.awaitingCount, expected: expected.warning }))
      check('palette ' + palette + ': unread chip is the palette unread colour',
        chipMetrics.unread === expected.done, shows({ got: chipMetrics.unread, expected: expected.done }))
      check('palette ' + palette + ': running chip is the palette running colour',
        chipMetrics.running === expected.ongoing, shows({ got: chipMetrics.running, expected: expected.ongoing }))
      check('palette ' + palette + ': today chip keeps the caption secondary colour',
        chipMetrics.today === COLORS.secondary, shows({ got: chipMetrics.today, expected: COLORS.secondary }))
      check('palette ' + palette + ': failed chip keeps the stock error colour',
        chipMetrics.failed === COLORS.error, shows({ got: chipMetrics.failed, expected: COLORS.error }))
      paletteMetrics[palette] = measured
    })
    metrics.palettes = paletteMetrics
  }

  function checkCustomPalette() {
    var pop = document.getElementById('pop-custom-filled')
    ;['warning', 'ongoing', 'done', 'error', 'idle'].forEach(function (dot) {
      var el = pop.querySelector('.wbp-dot[data-dot="' + dot + '"]')
      var got = window.getComputedStyle(el).backgroundColor
      check('palette custom: popover ' + dot + ' row marker takes the custom colour',
        got === CUSTOM[dot], shows({ got: got, expected: CUSTOM[dot] }))
    })

    var bar = document.querySelector('#palette-bar-custom .wbp-bar')
    var chipMetrics = {
      awaitingCount: window.getComputedStyle(bar.querySelector('.wbp-chip[data-chip="awaiting"] .wbp-chipCount')).color,
      unread: window.getComputedStyle(bar.querySelector('.wbp-chip[data-chip="unread"]')).color,
      running: window.getComputedStyle(bar.querySelector('.wbp-chip[data-chip="running"]')).color,
      today: window.getComputedStyle(bar.querySelector('.wbp-chip[data-chip="today"]')).color,
      failed: window.getComputedStyle(bar.querySelector('.wbp-chip[data-chip="failed"]')).color,
    }
    check('palette custom: awaiting chip count takes the custom warn colour',
      chipMetrics.awaitingCount === CUSTOM.warning, shows({ got: chipMetrics.awaitingCount, expected: CUSTOM.warning }))
    check('palette custom: unread chip takes the custom unread colour',
      chipMetrics.unread === CUSTOM.done, shows({ got: chipMetrics.unread, expected: CUSTOM.done }))
    check('palette custom: running chip takes the custom running colour',
      chipMetrics.running === CUSTOM.ongoing, shows({ got: chipMetrics.running, expected: CUSTOM.ongoing }))
    check('palette custom: today chip takes the custom today colour',
      chipMetrics.today === CUSTOM.today, shows({ got: chipMetrics.today, expected: CUSTOM.today }))
    check('palette custom: failed chip keeps the stock error colour (failures are not a palette key)',
      chipMetrics.failed === COLORS.error, shows({ got: chipMetrics.failed, expected: COLORS.error }))

    // Today only joins the palette under data-palette="custom"; presets keep
    // the neutral secondary colour (checked in checkPalettes above).
    var nativeBar = document.querySelector('#palette-bar-native .wbp-bar')
    check('palette native: today stays neutral and is not recoloured by a custom palette',
      window.getComputedStyle(nativeBar.querySelector('.wbp-chip[data-chip="today"]')).color === COLORS.secondary,
      shows({ got: window.getComputedStyle(nativeBar.querySelector('.wbp-chip[data-chip="today"]')).color }))

    var running = document.getElementById('rail-custom-running')
    var awaiting = document.getElementById('rail-custom-awaiting')
    var runningButton = running.querySelector('.wbp-railButton')
    var awaitingButton = awaiting.querySelector('.wbp-railButton')
    check('palette custom: rail running tone follows the custom running colour',
      window.getComputedStyle(runningButton).color === CUSTOM.ongoing,
      shows({ got: window.getComputedStyle(runningButton).color, expected: CUSTOM.ongoing }))
    check('palette custom: rail awaiting tone uses the custom warn colour for its solid button and badge',
      window.getComputedStyle(awaitingButton).backgroundColor === CUSTOM.warning
        && window.getComputedStyle(awaitingButton).color === 'rgb(255, 255, 255)'
        && window.getComputedStyle(awaiting.querySelector('.wbp-railBadge')).color === CUSTOM.warning,
      shows({ background: window.getComputedStyle(awaitingButton).backgroundColor }))

    metrics.customPalette = { popover: CUSTOM, chips: chipMetrics }
  }

  function checkGlyphPopover() {
    var pop = document.getElementById('pop-native-glyph')
    var warning = pop.querySelector('.wbp-dot[data-dot="warning"]')
    var ongoing = pop.querySelector('.wbp-dot[data-dot="ongoing"]')
    var done = pop.querySelector('.wbp-dot[data-dot="done"]')
    var idle = pop.querySelector('.wbp-dot[data-dot="idle"]')
    var warningRect = rect(warning)
    var ongoingRect = rect(ongoing)
    var doneRect = rect(done)
    var idleRect = rect(idle)
    var warningAfter = window.getComputedStyle(warning, '::after')
    var doneAfter = window.getComputedStyle(done, '::after')
    var idleAfter = window.getComputedStyle(idle, '::after')
    var rotor = ongoing.querySelector('.wbp-glyphRotor')
    var arcs = ongoing.querySelectorAll('.wbp-glyphArc')
    var rotorStyle = rotor === null ? null : window.getComputedStyle(rotor)
    var arcNames = Array.prototype.slice.call(arcs).map(function (arc) { return window.getComputedStyle(arc).animationName })
    var ongoingAfterDisplay = window.getComputedStyle(ongoing, '::after').display

    metrics['pop-glyph'] = {
      warning: { rect: warningRect, background: window.getComputedStyle(warning).backgroundColor, after: { color: warningAfter.backgroundColor, width: warningAfter.width, height: warningAfter.height } },
      ongoing: { rect: ongoingRect, background: window.getComputedStyle(ongoing).backgroundColor, rotorAnimation: rotorStyle && rotorStyle.animationName, arcAnimations: arcNames, afterDisplay: ongoingAfterDisplay },
      done: { rect: doneRect, afterColor: doneAfter.backgroundColor },
      idle: { rect: idleRect, afterColor: idleAfter.backgroundColor },
    }

    check('glyph popover: warning / done / idle dots keep the 10px StateDot slot',
      warningRect.width === 10 && warningRect.height === 10 && doneRect.width === 10 && doneRect.height === 10 && idleRect.width === 10 && idleRect.height === 10,
      shows({ warning: warningRect, done: doneRect, idle: idleRect }))
    check('glyph popover: row dots drop their filled background', [warning, ongoing, done, idle].every(function (dot) {
      return window.getComputedStyle(dot).backgroundColor === 'rgba(0, 0, 0, 0)'
    }), shows([warning, ongoing, done, idle].map(function (dot) { return window.getComputedStyle(dot).backgroundColor })))
    check('glyph popover: running row uses the 14px spinner slot', ongoingRect.width === 14 && ongoingRect.height === 14,
      shows(ongoingRect))
    check('glyph popover: spinner rotates with the stock OngoingLoader keyframes',
      rotorStyle !== null && rotorStyle.animationName.indexOf('wbp-glyph-rotate') !== -1 && arcNames.length === 2
        && arcNames[0].indexOf('wbp-glyph-breathe-left') !== -1 && arcNames[1].indexOf('wbp-glyph-breathe-right') !== -1,
      shows({ rotor: rotorStyle && rotorStyle.animationName, arcs: arcNames }))
    check('glyph popover: running row draws no circular core',
      ongoingAfterDisplay === 'none', shows({ display: ongoingAfterDisplay }))
    check('glyph popover: warning core is 6px and takes the palette colour',
      warningAfter.backgroundColor === COLORS.warn && px(warningAfter.width) >= 5 && px(warningAfter.width) <= 7,
      shows({ color: warningAfter.backgroundColor, width: warningAfter.width, height: warningAfter.height }))
    check('glyph popover: done / idle cores take their palette colours',
      doneAfter.backgroundColor === COLORS.success && idleAfter.backgroundColor === COLORS.idle,
      shows({ done: doneAfter.backgroundColor, idle: idleAfter.backgroundColor }))

    var filled = document.getElementById('pop-native-filled')
    var filledOngoing = filled.querySelector('.wbp-dot[data-dot="ongoing"]')
    check('filled popover: markers stay 6px filled dots, not glyph slots',
      rect(filledOngoing).width === 6 && rect(filledOngoing).height === 6 && window.getComputedStyle(filledOngoing).backgroundColor === COLORS.tertiary,
      shows({ rect: rect(filledOngoing), background: window.getComputedStyle(filledOngoing).backgroundColor }))
  }

  function checkRailTones() {
    var running = document.getElementById('rail-cool-running')
    var awaiting = document.getElementById('rail-cool-awaiting')
    var runningButton = running.querySelector('.wbp-railButton')
    var awaitingButton = awaiting.querySelector('.wbp-railButton')
    var expected = PALETTES.cool
    metrics['rail-tones'] = {
      running: { color: window.getComputedStyle(runningButton).color, background: window.getComputedStyle(runningButton).backgroundColor },
      awaiting: {
        color: window.getComputedStyle(awaitingButton).color,
        background: window.getComputedStyle(awaitingButton).backgroundColor,
        badgeColor: window.getComputedStyle(awaiting.querySelector('.wbp-railBadge')).color,
      },
    }
    check('rail: running tone follows the cool palette', window.getComputedStyle(runningButton).color === expected.ongoing,
      shows({ got: window.getComputedStyle(runningButton).color, expected: expected.ongoing }))
    check('rail: awaiting tone uses the palette colour for its solid button and badge',
      window.getComputedStyle(awaitingButton).backgroundColor === expected.warning
        && window.getComputedStyle(awaitingButton).color === 'rgb(255, 255, 255)'
        && window.getComputedStyle(awaiting.querySelector('.wbp-railBadge')).color === expected.warning,
      shows(metrics['rail-tones'].awaiting))
  }

  function checkDockSide() {
    var strip = document.getElementById('dock-side-strip')
    var root = document.getElementById('dock-side-sample')
    var right = document.getElementById('dock-side-right')
    var bottom = document.getElementById('dock-side-bottom')
    var rootRect = rect(root)
    var rightRect = rect(right)
    var bottomRect = rect(bottom)
    var rightGlyphRect = rect(right.querySelector('svg'))
    var bottomGlyphRect = rect(bottom.querySelector('svg'))
    var rootStyle = window.getComputedStyle(root)
    var rightStyle = window.getComputedStyle(right)
    var bottomStyle = window.getComputedStyle(bottom)
    var after = window.getComputedStyle(bottom, '::after')
    var activeBackground = rightStyle.backgroundColor

    metrics.dockSide = {
      root: rootRect,
      display: rootStyle.display,
      right: rightRect,
      bottom: bottomRect,
      rightGlyph: rightGlyphRect,
      bottomGlyph: bottomGlyphRect,
      ink: { active: rightStyle.color, inactive: bottomStyle.color },
      border: { active: rightStyle.borderTopColor, inactive: bottomStyle.borderTopColor },
      backgrounds: { active: activeBackground, inactive: bottomStyle.backgroundColor },
      tooltip: { content: after.content, visibility: after.visibility, opacity: after.opacity },
    }

    check('dock side: the two-state group is a 28px flex control with two 24px radio buttons',
      rootRect.height === 28 && Math.abs(rootRect.width - 53) <= 1
        // The strip is a flex container, so a flex item's inline-flex computes to flex.
        && rootStyle.display === 'flex'
        && rightRect.width === 24 && rightRect.height === 24
        && bottomRect.width === 24 && bottomRect.height === 24
        && Math.abs(rightRect.top - bottomRect.top) <= 0.5,
      shows(metrics.dockSide))
    check('dock side: the group sits in the top strip row before split and chrome',
      Math.abs(rightRect.top - rootRect.top - 2) <= 1
        && rootRect.bottom <= rect(strip).bottom + 0.5
        && rightRect.left < bottomRect.left
        && bottomRect.right <= rect(document.getElementById('dock-side-strip').lastElementChild).left + 0.5,
      shows({ root: rootRect, strip: rect(strip) }))
    check('dock side: the selected option takes the business accent for ink and border',
      rightStyle.color === 'rgb(37, 99, 235)'
        && rightStyle.borderTopColor === 'rgb(37, 99, 235)'
        && rightStyle.borderTopStyle === 'solid'
        && rightStyle.borderTopWidth === '1px'
        && rightStyle.borderRadius === '5px',
      shows({ color: rightStyle.color, border: rightStyle.borderTopColor, borderRadius: rightStyle.borderRadius }))
    check('dock side: the selected option has a tinted fill distinct from the pane ground',
      activeBackground !== 'rgba(0, 0, 0, 0)' && activeBackground !== 'rgb(255, 255, 255)'
        && bottomStyle.backgroundColor === 'rgba(0, 0, 0, 0)',
      shows({ active: activeBackground, inactive: bottomStyle.backgroundColor }))
    check('dock side: the unselected option keeps secondary ink and a transparent border',
      bottomStyle.color === 'rgb(92, 99, 112)'
        && bottomStyle.borderTopColor === 'rgba(0, 0, 0, 0)',
      shows({ color: bottomStyle.color, border: bottomStyle.borderTopColor }))
    check('dock side: both 16px glyphs sit inside their buttons without escaping',
      rightGlyphRect.width === 16 && rightGlyphRect.height === 16
        && bottomGlyphRect.width === 16 && bottomGlyphRect.height === 16
        && within(rightGlyphRect, rightRect, 1) && within(bottomGlyphRect, bottomRect, 1),
      shows({ rightGlyph: rightGlyphRect, bottomGlyph: bottomGlyphRect }))
    check('dock side: the tooltip is fed by the button label and stays hidden at rest',
      typeof after.content === 'string' && after.content.indexOf('停靠于底部') !== -1
        && after.visibility === 'hidden' && after.opacity === '0',
      shows(metrics.dockSide.tooltip))
  }

  function checkScreenReaderOnly() {
    var nodes = Array.prototype.slice.call(document.querySelectorAll('.wbp-srOnly'))
    var samples = nodes.slice(0, 4).map(function (node) {
      var box = rect(node)
      var style = window.getComputedStyle(node)
      return {
        width: box.width,
        height: box.height,
        position: style.position,
        overflow: style.overflow,
        clip: style.clip,
        clipPath: style.clipPath,
        role: node.getAttribute('role'),
        live: node.getAttribute('aria-live'),
        atomic: node.getAttribute('aria-atomic'),
        text: node.textContent,
      }
    })
    metrics.srOnly = { count: nodes.length, samples: samples }

    check('screen-reader: live summary is visually hidden', nodes.length > 0 && nodes.every(function (node) {
      var box = rect(node)
      var style = window.getComputedStyle(node)
      return box.width <= 1 && box.height <= 1 && style.position === 'absolute' && style.overflow === 'hidden'
        && (style.clipPath.indexOf('inset') !== -1 || style.clip.indexOf('rect') !== -1)
    }), shows(metrics.srOnly))
    check('screen-reader: live summary is a polite atomic status sentence', nodes.length > 0 && nodes.every(function (node) {
      return node.getAttribute('role') === 'status'
        && node.getAttribute('aria-live') === 'polite'
        && node.getAttribute('aria-atomic') === 'true'
        && node.textContent.indexOf('会话状态：') === 0
    }), shows(metrics.srOnly))
  }

  /* ── circular icons under the DSH 0.4 global corner-shape theme ───────── */

  function checkRoundShapes() {
    var supported = !!(window.CSS && window.CSS.supports && window.CSS.supports('corner-shape', 'superellipse(1.5)'))
    // `round` is the authored value; Chromium serializes its computed value as
    // the equivalent superellipse(1) once subpixel corner interpolation applies.
    var isRound = function (value) { return value === 'round' || value === 'superellipse(1)' }
    var pillBar = document.querySelector('#palette-bar-native .wbp-bar')
    var glyphBar = document.querySelector('#footer-no-cost-glyph .wbp-bar')
    var dotsBar = document.getElementById('status-dots')
    var rail = document.getElementById('rail-cool-running')
    var filledPop = document.getElementById('pop-native-filled')
    var glyphPop = document.getElementById('pop-native-glyph')

    var filledDot = filledPop.querySelector('.wbp-dot[data-dot="warning"]')
    var glyphDot = glyphPop.querySelector('.wbp-dot[data-dot="warning"]')
    var glyphDotAfter = window.getComputedStyle(glyphDot, '::after')
    var dotsChip = dotsBar.querySelector('.wbp-chip')
    var dotsBefore = window.getComputedStyle(dotsChip, '::before')
    var glyph = glyphBar.querySelector('.wbp-glyph[data-glyph="awaiting"]')
    var glyphAfter = window.getComputedStyle(glyph, '::after')
    var trackStyle = window.getComputedStyle(glyphBar.querySelector('.wbp-glyphTrack'))
    var arcStyle = window.getComputedStyle(glyphBar.querySelector('.wbp-glyphArc'))

    var roundValues = {
      filledDot: window.getComputedStyle(filledDot).cornerShape,
      glyphDot: window.getComputedStyle(glyphDot).cornerShape,
      glyphDotAfter: glyphDotAfter.cornerShape,
      dotsBefore: dotsBefore.cornerShape,
      glyphAfter: glyphAfter.cornerShape,
      track: trackStyle.cornerShape,
      arc: arcStyle.cornerShape,
      chip: window.getComputedStyle(pillBar.querySelector('.wbp-chip')).cornerShape,
      chipCount: window.getComputedStyle(pillBar.querySelector('.wbp-chipCount')).cornerShape,
      railBadge: window.getComputedStyle(rail.querySelector('.wbp-railBadge')).cornerShape,
    }

    var geometry = {
      filledDot: rect(filledDot),
      glyphDot: rect(glyphDot),
      glyph: rect(glyph),
      dotsBefore: { width: dotsBefore.width, height: dotsBefore.height },
      glyphAfter: { width: glyphAfter.width, height: glyphAfter.height },
      glyphDotAfter: { width: glyphDotAfter.width, height: glyphDotAfter.height },
      track: { width: trackStyle.width, height: trackStyle.height },
      arc: { width: arcStyle.width, height: arcStyle.height },
    }

    var square = function (box) { return box.width === box.height }
    metrics.roundShapes = { supported: supported, roundValues: roundValues, geometry: geometry }

    if (supported) {
      check('round icons: DSH corner-shape theme is active for ordinary surfaces',
        window.getComputedStyle(filledPop.querySelector('.wbp-pop')).cornerShape.indexOf('superellipse') === 0,
        shows(window.getComputedStyle(filledPop.querySelector('.wbp-pop')).cornerShape))
      check('round icons: every dot, core, spinner ring and full-round pill opts out with corner-shape: round',
        Object.keys(roundValues).every(function (key) { return isRound(roundValues[key]) }), shows(roundValues))
    }
    check('round icons: all circular boxes have equal width and height',
      square(geometry.filledDot) && square(geometry.glyphDot) && square(geometry.glyph)
        && square(geometry.dotsBefore) && square(geometry.glyphAfter) && square(geometry.glyphDotAfter)
        && square(geometry.track) && square(geometry.arc),
      shows({ geometry: geometry, square: Object.keys(geometry).map(function (key) { return key + ':' + square(geometry[key]) }) }))

    // Hostile-parent probe: four non-square flex hosts that stretch their child.
    // The 6px dot must keep its 6x6 box regardless of the host's aspect ratio.
    var host = document.createElement('div')
    host.style.cssText = 'position:absolute;left:-99999px;top:0;display:flex;align-items:stretch;visibility:hidden;'
    var probe = document.createElement('span')
    probe.className = 'wbp-dot'
    probe.setAttribute('data-dot', 'warning')
    host.appendChild(probe)
    document.body.appendChild(host)
    var ratios = [{ width: 120, height: 120 }, { width: 80, height: 120 }, { width: 130, height: 90 }, { width: 70, height: 160 }]
    var probes = ratios.map(function (size) {
      host.style.width = size.width + 'px'
      host.style.height = size.height + 'px'
      var box = rect(probe)
      return { host: size, dot: box, ok: box.width === 6 && box.height === 6 }
    })
    document.body.removeChild(host)
    metrics.roundShapes.stretchProbes = probes
    check('round icons: a 6px dot stays 6x6 inside four non-square stretch hosts',
      probes.every(function (item) { return item.ok }), shows(probes))

    // The dot style paints through ::before, and the glyph style through a
    // visible .wbp-glyph. Force the owning chip to stretch its flex children
    // and check both keep their intended square geometry.
    var probeHost = document.createElement('div')
    probeHost.style.cssText = 'position:absolute;left:-99999px;top:0;visibility:hidden;'
    probeHost.innerHTML = '<div class="wbp-bar" data-style="dots" data-palette="native" data-radius="pill">'
      + '<div class="wbp-chips"><button type="button" class="wbp-chip" data-chip="awaiting" style="align-items:stretch;animation:none">'
      + '<span class="wbp-glyph" data-glyph="awaiting"></span><span class="wbp-chipLabel">待确认</span>'
      + '<span class="wbp-chipCount"><span>1</span></span></button></div></div>'
    document.body.appendChild(probeHost)
    var stretchedChip = probeHost.querySelector('.wbp-chip')
    var stretchedBefore = window.getComputedStyle(stretchedChip, '::before')
    var dotsProbe = { width: stretchedBefore.width, height: stretchedBefore.height }
    var stretchedBar = probeHost.querySelector('.wbp-bar')
    stretchedBar.setAttribute('data-style', 'glyph')
    var glyphProbe = rect(probeHost.querySelector('.wbp-glyph'))
    document.body.removeChild(probeHost)
    metrics.roundShapes.chipProbes = { dotsBefore: dotsProbe, glyph: glyphProbe }
    check('round icons: chip pseudo-dot and glyph keep square geometry inside a stretched button',
      dotsProbe.width === '7px' && dotsProbe.height === '7px' && glyphProbe.width === 10 && glyphProbe.height === 10,
      shows(metrics.roundShapes.chipProbes))
  }

  function checkHostFeedback() {
    var refusedRoot = document.getElementById('host-feedback-refused')
    var pendingRoot = document.getElementById('host-feedback-pending')
    var refused = refusedRoot.querySelector('.wbp-hostSync')
    var pending = pendingRoot.querySelector('.wbp-hostSync')
    var retry = refused.querySelector('.wbp-hostRetry')
    var refusedSwitch = refusedRoot.querySelector('.wbp-switch')
    var pendingSwitch = pendingRoot.querySelector('.wbp-switch')
    var refusedStyle = window.getComputedStyle(refused)
    var pendingStyle = window.getComputedStyle(pending)
    var retryStyle = window.getComputedStyle(retry)
    metrics.hostFeedback = {
      refused: { role: refused.getAttribute('role'), color: refusedStyle.color, display: refusedStyle.display },
      pending: { role: pending.getAttribute('role'), color: pendingStyle.color, display: pendingStyle.display },
      retry: { color: retryStyle.color, background: retryStyle.backgroundColor, borderWidth: retryStyle.borderTopWidth },
      switches: { refusedDisabled: refusedSwitch.disabled, pendingDisabled: pendingSwitch.disabled, pendingBusy: pendingSwitch.getAttribute('aria-busy') },
    }

    check('host sync: refused row is an alert in the error colour with a retry button',
      refused.getAttribute('role') === 'alert' && refused.getAttribute('data-phase') === 'failed'
        && refusedStyle.color === 'rgb(239, 68, 68)' && retry !== null && retry.textContent === '重试'
        && refusedSwitch.disabled === false,
      shows(metrics.hostFeedback))
    check('host sync: pending row is a status while the switch is disabled and busy',
      pending.getAttribute('role') === 'status' && pending.getAttribute('data-phase') === 'pending'
        && pendingStyle.color === 'rgb(143, 149, 158)' && pendingStyle.display === 'flex'
        && pendingSwitch.disabled === true && pendingSwitch.getAttribute('aria-busy') === 'true'
        && refusedSwitch.disabled === false,
      shows(metrics.hostFeedback))
    check('host sync: retry uses the business accent without a control fill or border',
      retryStyle.color === 'rgb(37, 99, 235)' && retryStyle.backgroundColor === 'rgba(0, 0, 0, 0)'
        && retryStyle.borderTopWidth === '0px',
      shows(metrics.hostFeedback.retry))
  }

  window.__runLayoutChecks = function () {
    checkWideFooter('footer-no-cost', { glyph: false })
    checkWideFooter('footer-cost-meter', { glyph: false, costMeter: true })
    checkWideFooter('footer-no-cost-glyph', { glyph: true })
    checkCollapsedRail()
    checkPalettes()
    checkCustomPalette()
    checkGlyphPopover()
    checkRailTones()
    checkDockSide()
    checkScreenReaderOnly()
    checkRoundShapes()
    checkHostFeedback()
    return { checks: results, metrics: metrics }
  }
})()
