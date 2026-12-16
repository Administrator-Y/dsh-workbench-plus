/**
 * Host-side configuration for the plugin's cross-process features.
 *
 * Two features need the browser and the Host to agree on whether they are on:
 * - local-file links: the browser intercepts clicks and this half registers the
 *   skill/prompt rule that teaches the model how to write the links;
 * - terminal auto-detection: the browser owns the settings switch and this half
 *   appends discovered shells to the Terminal Controller's shell list.
 * They run in different processes and cannot read each other's memory.
 *
 * A `volatile` field in the plugin's own Config is the bridge DSH provides: the
 * browser writes it through `ctx.configForms`, the value lives in the profile
 * configuration, and the loader hands this half a live reference so a change
 * is seen without a remount.
 *
 * Three details decide whether the namespace shows up at all, and all three
 * were discovered the hard way — a schema the settings provider cannot reach
 * produces no form, the browser then reports the namespace `unavailable`, and
 * every write is refused with nothing to read in the console:
 *
 * 1. The schema has to reach the loader as `fiber.runtime.Config`. The loader
 *    mounts `exports.default ?? exports`, so a plugin exporting
 *    `default { apply }` beside named exports hides `Config` from every
 *    settings lookup. Four releases were spent reworking this schema before
 *    that was found; the entry now repeats `Config` on its default object.
 * 2. `.volatile()` returns a marked copy rather than mutating, so the marked
 *    node has to be the one the schema holds. The loop below assigns it back.
 * 3. The marker only exists from schemastery 3.18.4. A deployment resolves this
 *    package's own range, so an older copy can reach here; the loop below
 *    detects that and leaves the schema unmarked rather than throwing at import
 *    time, where "failed to import" names no cause.
 */
import z from '@deepseek-ai/schemastery'

/** Field name shared by the Host schema and the browser scope. */
export const LINK_ENABLED_FIELD = 'linkEnabled'

/** Switch for appending discovered shells to the Terminal Controller list. */
export const SHELL_ENABLED_FIELD = 'shellEnabled'

/** Schema before marking; marked below into the exported `Config`. */
const baseSchema = z.object({
  [LINK_ENABLED_FIELD]: z.boolean().default(true),
  [SHELL_ENABLED_FIELD]: z.boolean().default(true),
})

/**
 * Apply the volatile marker to every field, mirroring `dsh-settings`' own
 * requirements: the marker is per field, it decides which paths a settings
 * write accepts, and a marked node must be the one the schema actually holds.
 *
 * A schemastery node is a callable function with schema properties, not a
 * plain object — `typeof` is `'function'`. A guard that accepts only objects
 * therefore classifies every real schema as unsupported and silently leaves
 * it unmarked, which is indistinguishable from the schema being absent.
 * @returns {'configured' | 'unsupported'} whether marking was possible.
 */
export const fieldVolatility = (() => {
  const dict = baseSchema.dict ?? {}
  for (const key of Object.keys(dict)) {
    const field = dict[key]
    const markable = (typeof field === 'object' || typeof field === 'function') && field !== null
    if (!markable || typeof field.volatile !== 'function') return 'unsupported'
    dict[key] = field.volatile()
  }
  return 'configured'
})()

/** Configuration schema, exported under the name the settings provider reads. */
export const Config = baseSchema

/**
 * Read one config field, unwrapping a volatile live reference.
 *
 * A volatile field does not arrive as its value: the loader hands over an
 * object with `get()` and updates it in place. Duck-typing keeps this working
 * on a host that passes the plain value instead.
 * @param {unknown} value - raw config field.
 * @returns {unknown} the current value.
 */
function liveValue(value) {
  return value !== null && typeof value === 'object' && typeof value.get === 'function' ? value.get() : value
}

/**
 * Read the link switch out of the resolved configuration.
 *
 * Absent means on: every release before this switch existed routed links, so an
 * older profile must not silently stop registering the skill.
 * @param {unknown} config - resolved plugin configuration.
 * @returns {boolean} whether the feature is on.
 */
export function linkEnabledOf(config) {
  if (config === null || typeof config !== 'object') return true
  return liveValue(config[LINK_ENABLED_FIELD]) !== false
}

/**
 * Read the shell auto-detection switch out of the resolved configuration.
 *
 * Absent means on: shell discovery existed before the switch, and an older
 * profile must keep seeing its detected shells. Only an explicit `false`
 * turns the feature off.
 * @param {unknown} config - resolved plugin configuration.
 * @returns {boolean} whether shell auto-detection is on.
 */
export function shellEnabledOf(config) {
  if (config === null || typeof config !== 'object') return true
  return liveValue(config[SHELL_ENABLED_FIELD]) !== false
}
