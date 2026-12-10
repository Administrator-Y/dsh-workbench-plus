/**
 * Minimal stand-in for `@deepseek-ai/schemastery`.
 *
 * The real library ships with the DSH runtime, so a plain `node --test` cannot
 * resolve it. The plugin's `lib/config.js` imports it at module load, which
 * would make every test file that touches the Host half fail to parse.
 *
 * The surface modelled here deliberately mirrors three behaviours the plugin
 * depends on, because each one was the bug once:
 *
 * - a schema node is a **callable function** carrying schema properties, so
 *   `typeof node` is `'function'`. A guard written for plain objects rejects
 *   every real node and silently leaves it unmarked.
 * - `volatile()` returns a **new** marked node instead of mutating in place, so
 *   a caller that ignores the return value loses the mark.
 * - the marked node reports `meta.volatile === true` through `toJSON()`, which
 *   is what `dsh-settings` scans for when it decides whether a namespace gets a
 *   projected form at all.
 */

/** One chainable field description, shaped like the real callable node. */
function field(marks = [], inherited = {}) {
  const self = (data) => data
  /** Markers applied to this node, in chain order. */
  self.marks = marks
  /** Default carried by this node, as `meta.default` is in the real library. */
  self.defaultValue = inherited.defaultValue
  /**
   * Return a marked copy. Not a mutation: the whole point is that a caller
   * must use the return value. The copy keeps the state already set on the
   * node, as the real `Schema(this)` clone does.
   * @returns {object} marked copy.
   */
  self.volatile = () => field([...marks, 'volatile'], self)
  self.default = (value) => {
    const next = field([...marks, 'default'], self)
    next.defaultValue = value
    return next
  }
  self.required = () => field([...marks, 'required'], self)
  self.pattern = () => self
  self.min = () => self
  self.max = () => self
  self.step = () => self
  self.int = () => self
  self.hidden = () => self
  self.description = () => self
  /** The node shape the runtime inspects. */
  self.toJSON = () => {
    const meta = { volatile: marks.includes('volatile') }
    if (self.defaultValue !== undefined) meta.default = self.defaultValue
    return { type: 'boolean', meta }
  }
  return self
}

/**
 * Build the schema factory surface.
 * @returns {object} a `z`-shaped object with the builders this plugin uses.
 */
export function createSchema() {
  const z = {
    boolean: () => field(),
    string: () => field(),
    number: () => field(),
    /** An object schema: callable too, holding its fields on `dict`. */
    object: (dict) => {
      const schema = (data) => data
      schema.type = 'object'
      schema.dict = { ...(dict ?? {}) }
      schema.prefault = () => schema
      schema.default = () => schema
      schema.description = () => schema
      schema.toJSON = () => ({ type: 'object', dict: {} })
      return schema
    },
  }
  return z
}

export default createSchema()
