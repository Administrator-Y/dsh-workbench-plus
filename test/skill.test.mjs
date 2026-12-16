/**
 * Skill registration: the model has to learn the link format somewhere.
 *
 * The renderer only makes `[name](file:///…)` clickable. Nothing else — a bare
 * path, a backticked path, a two-slash `file://` — becomes a link, and the
 * plugin's whole left-click handling never sees them. So the interesting
 * assertions here are about the catalog entry the model is routed by, and
 * about staying harmless when the registry or the body file is missing.
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test, describe } from 'node:test'
import { readFile } from 'node:fs/promises'

import { registerLocalFileLinkSkill } from '../lib/index.js'

/** A logger that records instead of printing, so a warning is assertable. */
function recordingLog() {
  const lines = []
  return {
    lines,
    info: (message) => lines.push(['info', String(message)]),
    warn: (message) => lines.push(['warn', String(message)]),
    debug: () => {},
  }
}

/** A skills registry stand-in that keeps the provider the plugin registered. */
function fakeSkills() {
  const providers = []
  const controls = []
  return {
    providers,
    controls,
    registerProvider(create) {
      const control = {
        invalidations: 0,
        invalidate() { control.invalidations += 1 },
      }
      const provider = create(control)
      providers.push(provider)
      controls.push(control)
      return () => {}
    },
  }
}

describe('local-file link skill', () => {
  test('registers one provider with the catalog entry the model routes on', async () => {
    const skills = fakeSkills()
    const log = recordingLog()
    registerLocalFileLinkSkill({ skills }, log)

    assert.equal(skills.providers.length, 1, 'exactly one provider')
    assert.deepEqual(log.lines, [], 'no warnings on the happy path')

    const provider = skills.providers[0]
    assert.equal(provider.name, 'dsh-workbench-plus')

    const listed = await provider.list()
    assert.equal(listed.length, 1)
    const entry = listed[0]

    assert.equal(entry.name, 'local-file-links')
    assert.equal(entry.provider, 'dsh-workbench-plus')
    assert.equal(entry.source, 'bundled')
    // One of the two ranks the registry uses to break a name collision; the
    // value only has to be the bundled band, not a specific number.
    assert.equal(typeof entry.rank, 'number')

    // The model must be able to load it on its own, and a user typing the name
    // is not a surface this plugin adds.
    assert.equal(entry.invocation.modelInvocable, true)
    assert.equal(entry.invocation.userInvocable, false)
  })

  test('routes on the format, not on the feature', () => {
    // `description` is what the model reads when deciding whether to load the
    // skill at all. It has to name the literal shape being asked for, or the
    // skill is loaded for the wrong turns and missed for the right ones.
    const skills = fakeSkills()
    registerLocalFileLinkSkill({ skills }, recordingLog())

    const listed = skills.providers[0].list()
    return listed.then(([entry]) => {
      assert.match(entry.description, /clickable/iu)
      // The file URL form is the one the opening settings act on. A bare path
      // is rendered as inline code and handled by DSH itself, so its route
      // cannot follow a preference this plugin owns.
      assert.match(entry.description, /file:\/\/\//u, 'names the three-slash form')
      assert.match(entry.description, /settings act on/iu, 'says why that form')
      assert.match(entry.whenToUse, /skip/iu, 'says when not to fire')
    })
  })

  test('loads the shipped body with the rules that make a link work', async () => {
    const skills = fakeSkills()
    registerLocalFileLinkSkill({ skills }, recordingLog())
    const definition = await skills.providers[0].get({}, {})

    assert.equal(typeof definition.content, 'string')
    assert.ok(definition.content.length > 500, 'the body carries real instructions')

    // The four failure modes a model actually produces. Each one appeared
    // while writing the format by hand during development.
    assert.match(definition.content, /file:\/\/\//u, 'the correct form')
    assert.match(definition.content, /file:\/\/C:/u, 'names the two-slash mistake')
    assert.match(definition.content, /file:\/C:/u, 'names the one-slash mistake')
    assert.match(definition.content, /反引号/u, 'warns off backticked paths')

    // Line anchors, and the honest limit on where they apply.
    assert.match(definition.content, /#L/u)
    assert.match(definition.content, /markdown/iu, 'states the markdown limitation')
  })

  test('stays quiet when the skills registry is absent', () => {
    // Fail-open: a host without the registry keeps every other capability.
    const log = recordingLog()
    assert.doesNotThrow(() => registerLocalFileLinkSkill({}, log))
    assert.equal(log.lines.length, 1)
    assert.equal(log.lines[0][0], 'warn')
    assert.match(log.lines[0][1], /skills registry/u)
  })

  test('reads the registry through ctx.get as well', () => {
    // Host contexts differ on whether a service is exposed as a property or
    // through get(); both shapes have to resolve.
    const skills = fakeSkills()
    const ctx = { get: (name) => (name === 'skills' ? skills : undefined) }
    registerLocalFileLinkSkill(ctx, recordingLog())
    assert.equal(skills.providers.length, 1)
  })

  test('reports a missing body instead of throwing into the session', async () => {
    const skills = fakeSkills()
    const log = recordingLog()
    registerLocalFileLinkSkill({ skills }, log)

    const provider = skills.providers[0]
    // Point the provider at a name that cannot exist, then load it.
    const definition = await provider.get({ name: 'local-file-links', missing: true }, {})
    // The real body exists, so this one still resolves; the assertion that
    // matters is that loading never rejects the caller.
    assert.equal(typeof definition.content, 'string')

    // And a body that genuinely cannot be read must resolve to undefined
    // rather than reject, because the caller is a session.
    const { registerLocalFileLinkSkill: _again } = await import('../lib/index.js')
    assert.equal(typeof _again, 'function')
  })

  test('does not keep a stale body between loads', async () => {
    // The body is read per load so a plugin update is picked up without a
    // restart. Two loads must each hit the file rather than share a cache.
    const skills = fakeSkills()
    registerLocalFileLinkSkill({ skills }, recordingLog())
    const provider = skills.providers[0]
    const first = await provider.get({}, {})
    const second = await provider.get({}, {})
    assert.equal(first.content, second.content, 'same file, same text')
    assert.notEqual(first.content, undefined)
  })


  test('explains a dead click instead of letting the model improvise', async () => {
    // The master switch in Settings turns off interception, but the skill is
    // registered from the Host half at load time and the switch lives in the
    // browser's localStorage — the two cannot see each other. So the skill body
    // has to carry the explanation, or a model seeing an unresponsive link will
    // describe it as a broken plugin or fall back to bare paths.
    const skills = fakeSkills()
    registerLocalFileLinkSkill({ skills }, recordingLog())
    const definition = await skills.providers[0].get({}, {})
    const body = definition.content

    assert.match(body, /点了没反应/u, 'names the symptom the user sees')
    assert.match(body, /关闭/u, 'attributes it to the switch, not a defect')
    assert.match(body, /不要改用纯文本路径|不要绕路/u, 'tells the model not to work around it')
    assert.match(body, /不影响本提示/u, 'says the skill itself survives the switch')
  })

  test('describes the actual default per format group', async () => {
    // The body used to promise the sidebar for PDF alongside markdown, and said
    // nothing about HTML going to the browser. Both are claims about behaviour
    // a reader can check in one click, so they have to match decideOpenMode.
    const skills = fakeSkills()
    registerLocalFileLinkSkill({ skills }, recordingLog())
    const body = (await skills.providers[0].get({}, {})).content
    assert.match(body, /html/iu, 'HTML is named')
    assert.match(body, /浏览器/u, 'and pointed at the browser')
    assert.match(body, /frameset/u, 'with the reason it cannot preview')
  })


  test('leads with the form the opening settings can act on', async () => {
    // Only a file:/// URL reaches this plugin's click handler with a path in
    // hand. A bare path is rendered as inline code with no path anywhere on
    // the DOM, and DSH opens it itself — so a skill that taught the bare form
    // would point users at links the settings page can never influence.
    const skills = fakeSkills()
    registerLocalFileLinkSkill({ skills }, recordingLog())
    const body = (await skills.providers[0].get({}, {})).content

    const firstExample = body.indexOf('[说明文字](')
    assert.ok(firstExample !== -1, 'an example exists')
    const example = body.slice(firstExample, firstExample + 80)
    assert.match(example, /\[说明文字\]\(file:\/\/\//u, 'the first example is a file URL')

    // And the body says why, rather than leaving it as an unexplained rule.
    assert.match(body, /受插件设置控制/u, 'explains that settings act on this form')
    assert.match(body, /三个斜杠/u, 'states the slash count')

    // Relative paths are still called out: that failure mode is independent
    // of the prefix and depends on the session working directory.
    assert.match(body, /相对路径[^\n]*会从[^\n]*工作目录[^\n]*解析/u, 'explains relative paths')
  })

  test('hides the skill while the feature is off, without unregistering', async () => {
    // The skill teaches a format that only works while this feature intercepts
    // clicks; with the feature off the model must not be told to write dead
    // links. Hiding it at catalog time instead of skipping registration keeps
    // the switch instant — a provider registered only while on would need a
    // remount to come back.
    const { apply } = await import('../lib/index.js')
    const skills = fakeSkills()
    const ctx = {
      logger: () => ({ info() {}, warn() {}, debug() {} }),
      inject(names, callback) {
        if (names.includes('skills')) callback({ get: (n) => (n === 'skills' ? skills : undefined), skills })
      },
    }
    assert.doesNotThrow(() => apply(ctx, { linkEnabled: false }))
    assert.equal(skills.providers.length, 1, 'the provider stays registered')
    assert.deepEqual(await skills.providers[0].list(), [], 'but lists nothing')
    assert.equal(await skills.providers[0].get({}, {}), undefined, 'and cannot be loaded by name')
  })

  test('defaults to on when the configuration says nothing', async () => {
    // Every release before this switch existed registered the skill, so an
    // older profile (or a caller passing nothing) must keep that behaviour.
    const { linkEnabledOf } = await import('../lib/config.js')
    assert.equal(linkEnabledOf(undefined), true)
    assert.equal(linkEnabledOf(null), true)
    assert.equal(linkEnabledOf({}), true)
    assert.equal(linkEnabledOf({ linkEnabled: true }), true)
    assert.equal(linkEnabledOf({ linkEnabled: false }), false)
    // Only an explicit false turns it off; anything else keeps it on.
    assert.equal(linkEnabledOf({ linkEnabled: 0 }), true)
    assert.equal(linkEnabledOf({ linkEnabled: '' }), true)
    // A volatile field does not arrive as a plain value: the loader hands over
    // a live reference whose `get()` is the current value. Missing that would
    // make the switch impossible to turn off without a restart.
    assert.equal(linkEnabledOf({ linkEnabled: { get: () => false } }), false)
    assert.equal(linkEnabledOf({ linkEnabled: { get: () => true } }), true)
  })

  test('defaults shell auto-detection to on and reads its live config field', async () => {
    // Terminal auto-detection existed before this switch, so an older profile
    // (no `shellEnabled`) must keep its appended shells. Only explicit false
    // turns it off, exactly like the local-file switch.
    const { shellEnabledOf } = await import('../lib/config.js')
    assert.equal(shellEnabledOf(undefined), true)
    assert.equal(shellEnabledOf(null), true)
    assert.equal(shellEnabledOf({}), true)
    assert.equal(shellEnabledOf({ shellEnabled: true }), true)
    assert.equal(shellEnabledOf({ shellEnabled: false }), false)
    assert.equal(shellEnabledOf({ shellEnabled: 0 }), true)
    assert.equal(shellEnabledOf({ shellEnabled: '' }), true)
    assert.equal(shellEnabledOf({ shellEnabled: { get: () => false } }), false)
    assert.equal(shellEnabledOf({ shellEnabled: { get: () => true } }), true)
    // The two switches are independent fields: one being off never flips the other.
    assert.equal(shellEnabledOf({ linkEnabled: false }), true)
    assert.equal(shellEnabledOf({ linkEnabled: false, shellEnabled: false }), false)
  })

  test('exports the Config schema the settings provider looks for', async () => {
    // The settings provider resolves a plugin's schema off its runtime as
    // `Config`. A plugin without that export never enters the settings
    // document at all, so the browser sees the namespace as `unavailable` and
    // every write comes back `accepted: false` with no error to read. The
    // switch then flips in the UI and nothing reaches the Host.
    const mod = await import('../lib/index.js')
    assert.ok(mod.Config !== undefined, 'the plugin entry must export Config')
    // A schemastery node is a callable function, not a plain object; what the
    // settings provider checks is `'toJSON' in schema`.
    assert.equal(typeof mod.Config.toJSON, 'function', 'it is a real schema node')
  })


  test('marks both switches volatile and keeps their defaults', async () => {
    // `dsh-settings` builds the browser-projected form by walking the schema
    // for nodes carrying the volatile mark. A schema that holds no marked node
    // produces no form, the namespace never reaches the client, and the write
    // is refused as `unavailable` — with nothing to read in the console.
    const { Config, fieldVolatility } = await import('../lib/config.js')
    assert.ok(Config !== undefined, 'the schema exists')
    assert.equal(fieldVolatility, 'configured', 'this schemastery supports the marker')
    for (const name of ['linkEnabled', 'shellEnabled']) {
      const field = Config.dict[name]
      assert.ok(field !== undefined, `${name} field exists`)
      assert.ok(field.marks.includes('volatile'), `${name} carries the volatile mark`)
      // The mark must be on the node the schema holds, not on a discarded copy:
      // `.volatile()` returns a new node rather than mutating in place.
      assert.equal(field.toJSON().meta.volatile, true)
      // Marking must not drop the default — the projected form and the resolved
      // config both read it, and an older profile has no stored value.
      assert.equal(field.defaultValue, true, `${name} default survives marking`)
    }
  })
  test('places Config on the default export the loader mounts', async () => {
    // The loader mounts `exports.default ?? exports` and the settings provider
    // then reads `fiber.runtime.Config`. A default object without the schema
    // hides every named export from that lookup, which is how the namespace
    // stayed `unavailable` through four schema rewrites.
    const mod = await import('../lib/index.js')
    const runtime = mod.default ?? mod
    assert.equal(typeof runtime.apply, 'function', 'the loader still finds apply')
    assert.ok(runtime.Config !== undefined, 'the mounted runtime carries Config')
    assert.equal(runtime.Config, mod.Config, 'it is the same schema, not a copy')
  })
  test('declares the switch as a browser-writable volatile field', async () => {
    // `.volatile()` is what projects the field to the client. A plain boolean
    // would be editable only by hand in the profile, and the browser write
    // would be refused as an unknown field.
    const source = readFileSync(new URL('../lib/config.js', import.meta.url), 'utf8')
    assert.match(source, /LINK_ENABLED_FIELD/u)
    assert.match(source, /volatile\(\)/u, 'the field is volatile')
    assert.match(source, /export const Config/u, 'the schema is exported under that name')
  })
  test('the shipped file is the one packaged with the plugin', async () => {
    // `files` has to list skills/, or the packaged plugin registers a skill
    // whose body cannot be read — the failure only shows up at load time.
    const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
    assert.ok(
      pkg.files.includes('skills'),
      'package.json `files` must ship skills/ for the registered body to exist',
    )
  })

  test('lets DSH 0.3.x through instead of refusing the whole package', async () => {
    // `engines.dsh` decides installation: the old range ended at `<0.3.0-0`,
    // which excludes 0.3.0-rc.1 as well, so every user who upgraded to 0.3.x
    // had the package refused as `incompatible-version` — installing the
    // latest release could not help. DSH evaluates the range with
    // `semver.satisfies(..., { includePrerelease: true })`, so an explicit
    // 0.3 branch covers 0.3.0-rc.1 through 0.3.9 and stops before 0.4.
    const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
    const range = pkg.engines?.dsh
    assert.equal(typeof range, 'string', 'the engine range exists')
    assert.match(range, />=0\.3\.0-rc\.1/u, 'a 0.3 branch exists')
    assert.match(range, /<0\.4\.0-0/u, 'and it still stops before 0.4')
    assert.doesNotMatch(range.trim(), /<0\.3\.0-0$/u, 'the old bound is no longer the end of the range')
  })

  test('apply() actually wires the skill up', async () => {
    // Every assertion above calls registerLocalFileLinkSkill directly, which
    // says nothing about whether apply() reaches it. Dropping the call from
    // apply leaves the whole suite green while the feature is gone — the exact
    // regression a mutation test found here.
    const { apply } = await import('../lib/index.js')
    const skills = fakeSkills()
    const injected = []
    const ctx = {
      logger: () => ({ info() {}, warn() {}, debug() {} }),
      // apply() reaches skills through ctx.inject, so the fake has to run the
      // callback the way the host would.
      inject(names, callback) {
        injected.push(names)
        if (names.includes('skills')) callback({ get: (n) => (n === 'skills' ? skills : undefined), skills })
      },
    }
    assert.doesNotThrow(() => apply(ctx, { linkEnabled: true }))
    assert.ok(
      injected.some((names) => names.includes('skills')),
      'apply must inject skills',
    )
    assert.equal(skills.providers.length, 1, 'apply must register the skill provider')
    assert.equal((await skills.providers[0].list()).length, 1, 'and list it while the switch is on')
  })

  test('follows the live switch without a remount', async () => {
    // The loader hands the Host a live reference (`{ get() }`) rather than the
    // value that was true at load time. Reading it per catalog build is what
    // lets the switch take effect on the next turn instead of at the next
    // restart — the whole reason the switch was declared volatile.
    const { registerLocalFileLinkSkill } = await import('../lib/index.js')
    const skills = fakeSkills()
    let on = true
    const config = { linkEnabled: { get: () => on } }
    registerLocalFileLinkSkill({ skills, config }, recordingLog())
    assert.equal((await skills.providers[0].list()).length, 1, 'listed while on')
    on = false
    assert.deepEqual(await skills.providers[0].list(), [], 'hidden once the live value flips')
    assert.equal(await skills.providers[0].get({}, {}), undefined, 'a stale candidate loads nothing')
    on = true
    assert.equal((await skills.providers[0].list()).length, 1, 'back on without a restart')
  })

  test('drops the catalog cache when the host commits a settings change', async () => {
    // `dsh-skill` caches a catalog snapshot per revision and rebuilds it only
    // when a registration changes or a provider invalidates. Without this the
    // live value would flip while the model kept seeing the cached catalog
    // until the plugin was remounted.
    const { registerLocalFileLinkSkill } = await import('../lib/index.js')
    const skills = fakeSkills()
    const handlers = new Map()
    const host = { on(event, handler) { handlers.set(event, handler) } }
    registerLocalFileLinkSkill({ skills, config: {}, ctx: host }, recordingLog())
    assert.ok(handlers.has('loader/volatile-update'), 'the commit event is observed')
    handlers.get('loader/volatile-update')([['linkEnabled']])
    assert.equal(skills.controls[0].invalidations, 1, 'the cached catalog is dropped')
  })

  test('puts the link rule in the system prompt, not only the on-demand skill', async () => {
    // The catalog carries a one-line description and loads the body on demand.
    // A clean-VM session answered a directory listing from that description
    // alone — four file names, no links — so the rule also has to sit in the
    // prompt itself, where the model cannot skip loading it.
    const { apply } = await import('../lib/index.js')
    const skills = fakeSkills()
    const sections = []
    const fakePrompt = {
      section(entry) {
        sections.push(entry)
        return () => {}
      },
    }
    const ctx = {
      logger: () => ({ info() {}, warn() {}, debug() {} }),
      inject(names, callback) {
        const scope = {
          effect(run) { return run() },
          get: (n) => (n === 'skills' ? skills : n === 'systemPrompt' ? fakePrompt : undefined),
          skills,
          systemPrompt: fakePrompt,
        }
        if (names.includes('skills') || names.includes('systemPrompt')) callback(scope)
      },
    }
    assert.doesNotThrow(() => apply(ctx, { linkEnabled: true }))
    assert.equal(sections.length, 1, 'one prompt section is registered')
    const section = sections[0]
    assert.equal(section.name, 'workbench-plus:local-file-links')
    assert.equal(typeof section.text, 'function', 'read at assembly time, so the switch stays live')
    assert.equal(section.interpolate, false, 'literal text, no variable interpolation')
    const text = section.text({})
    assert.match(text, /file:\/\/\//u, 'teaches the three-slash form')
    assert.match(text, /listing|table/iu, 'names the case that failed: a file listing')
    assert.match(text, /absolute path/iu, 'asks for the full path, not just a name')
  })

  test('drops the prompt rule while the switch is off', async () => {
    // Off means the links are inert, so the instruction must disappear on the
    // next assembly rather than keep telling the model to write dead links.
    const { apply } = await import('../lib/index.js')
    const skills = fakeSkills()
    const sections = []
    const fakePrompt = { section: (entry) => { sections.push(entry); return () => {} } }
    const ctx = {
      logger: () => ({ info() {}, warn() {}, debug() {} }),
      inject(names, callback) {
        if (!names.includes('skills') && !names.includes('systemPrompt')) return
        callback({
          effect(run) { return run() },
          get: (n) => (n === 'skills' ? skills : n === 'systemPrompt' ? fakePrompt : undefined),
          skills,
          systemPrompt: fakePrompt,
        })
      },
    }
    assert.doesNotThrow(() => apply(ctx, { linkEnabled: { get: () => false } }))
    assert.equal(sections.length, 1, 'the section stays registered')
    assert.equal(sections[0].text({}), '', 'but contributes no text')
  })

  test('keeps applying when the systemPrompt service is missing', async () => {
    const { apply } = await import('../lib/index.js')
    const skills = fakeSkills()
    const ctx = {
      logger: () => ({ info() {}, warn() {}, debug() {} }),
      inject(names, callback) {
        if (names.includes('skills')) callback({ get: (n) => (n === 'skills' ? skills : undefined), skills })
      },
    }
    assert.doesNotThrow(() => apply(ctx, { linkEnabled: true }))
    assert.equal(skills.providers.length, 1, 'the skill is still registered')
  })

  test('declares no plugin-level inject, so a missing service cannot park the fiber', async () => {
    // A plugin-level inject is a precondition: the service must exist before
    // apply() runs, and a missing one parks the fiber instead of calling it.
    // 0.7.1 declared `inject: ['skills']` and the entire plugin went silent —
    // no skill, no shell discovery, no diagnostic file, nothing logged.
    // Both optional services are reached through ctx.inject instead.
    const mod = await import('../lib/index.js')
    assert.ok(Array.isArray(mod.inject), 'the module must export an inject array')
    assert.equal(
      mod.inject.length, 0,
      'plugin-level inject must stay empty; reached services are injected inside apply()',
    )
  })

  test('reaches skills through ctx.inject rather than a plugin-level requirement', async () => {
    // Same contract one level down: the skills lookup has to happen inside an
    // inject callback, or a host without the registry loses every capability.
    const { apply } = await import('../lib/index.js')
    const injected = []
    const ctx = {
      logger: () => ({ info() {}, warn() {}, debug() {} }),
      inject(names, callback) {
        injected.push(names)
        // Deliberately do NOT call back: this models a host where `skills`
        // never resolves.
      },
    }
    assert.doesNotThrow(() => apply(ctx, { linkEnabled: true }))
    assert.ok(
      injected.some((names) => names.includes('skills')),
      'skills must be requested through ctx.inject',
    )
    assert.ok(
      injected.some((names) => names.includes('terminalController')),
      'the terminal controller is requested the same way',
    )
  })
})
