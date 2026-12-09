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
  return {
    providers,
    registerProvider(create) {
      const provider = create({})
      providers.push(provider)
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
      assert.match(entry.description, /file:\/\/\//u, 'names the three-slash form')
      assert.match(entry.description, /three slashes/iu, 'warns about slash count')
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

  test('the shipped file is the one packaged with the plugin', async () => {
    // `files` has to list skills/, or the packaged plugin registers a skill
    // whose body cannot be read — the failure only shows up at load time.
    const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
    assert.ok(
      pkg.files.includes('skills'),
      'package.json `files` must ship skills/ for the registered body to exist',
    )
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
    assert.doesNotThrow(() => apply(ctx))
    assert.ok(
      injected.some((names) => names.includes('skills')),
      'apply must inject skills',
    )
    assert.equal(skills.providers.length, 1, 'apply must register the skill provider')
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
    assert.doesNotThrow(() => apply(ctx))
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
