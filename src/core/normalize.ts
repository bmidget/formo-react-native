import type { FieldDef, FieldInput, FieldNode, FormoBuildable, FormoDefinition, RuleSpec } from '../types'
import { blankLabel, firstEnabledOption, isMultiple, normalizeOptions, settleValue } from './options'
import { deepClone, deepMerge, getPath, humanize, isPlainObject, joinPath, setPath } from './utils'
import type { FormoConfig } from '../types'

const INPUT_TYPES = new Set(['text', 'email', 'password', 'number', 'tel', 'url', 'search'])

/** A builder (anything with `toSchema()`), as a definition */
function schemaOfBuilder(input: unknown): FieldDef | undefined {
  return input && typeof (input as { toSchema?: unknown }).toSchema === 'function' ? (input as { toSchema(): FieldDef }).toSchema() : undefined
}

/**
 * The entries of a `fields` object, formo-vue style: keys are aliases, strings
 * are drivers, builders are subforms / fields, falsy entries are skipped
 * (`admin: isAdmin && { driver: 'checkbox' }`)
 */
function fieldsObjectEntries(fields: Record<string, unknown>): FieldDef[] {
  const out: FieldDef[] = []
  for (const [alias, child] of Object.entries(fields)) {
    if (!child) continue
    if (typeof child === 'string') out.push({ alias, driver: child })
    else out.push({ ...(schemaOfBuilder(child) ?? (child as FieldDef)), alias })
  }
  return out
}

function toFieldDef(input: FieldInput | FormoBuildable): FieldDef {
  const built = schemaOfBuilder(input)
  if (built) return built
  if (typeof input === 'string') return { alias: input }
  if (Array.isArray(input)) {
    const [alias, driver, val, opts] = input
    return { ...(opts ?? {}), alias, ...(driver ? { driver } : {}), ...(input.length >= 3 ? { val } : {}) }
  }
  return input as FieldDef
}

function normalizeRules(rules: FieldDef['rules'], required?: boolean): RuleSpec[] {
  const list: RuleSpec[] = []
  if (required) list.push('required')
  if (!rules) return list
  if (typeof rules === 'string') {
    for (const part of rules.split('|').filter(Boolean)) list.push(part)
  } else if (Array.isArray(rules)) {
    if (typeof rules[0] === 'string' && (rules.length === 1 || Array.isArray(rules[1]))) {
      list.push(rules as RuleSpec)
    } else {
      for (const item of rules) {
        if (item !== undefined) list.push(item as RuleSpec)
      }
    }
  } else {
    list.push(rules)
  }
  return list
}

function normalizeNode(def: FieldDef, fallbackDriver = 'input', nested = true): FieldNode {
  let driver = typeof def.driver === 'string' && def.driver ? def.driver : ''
  let type = def.type

  if (driver.includes('|')) {
    ;[driver, type] = driver.split('|')
  }
  if (driver === 'bool') driver = 'checkbox'
  if (driver && INPUT_TYPES.has(driver)) {
    type = driver
    driver = 'input'
  }
  const hasFields = Array.isArray(def.fields)
    ? def.fields.some(Boolean)
    : isPlainObject(def.fields) && Object.values(def.fields).some(Boolean)
  if (!driver) {
    driver = hasFields || def.blueprint === true ? 'group' : fallbackDriver
  }
  // "form" is used once: a form added to a form is a subform (formo-vue)
  if (nested && driver === 'form') driver = 'group'

  const children: FieldNode[] = []
  if (Array.isArray(def.fields)) {
    for (const child of def.fields) if (child) children.push(normalizeNode(toFieldDef(child)))
  } else if (isPlainObject(def.fields)) {
    for (const childDef of fieldsObjectEntries(def.fields)) children.push(normalizeNode(childDef))
  }

  const alias = def.alias ?? 'formo'
  return {
    alias,
    driver,
    type,
    val: def.val ?? def.value,
    // `false` / `null` hide the label (formo-vue): resolved to ''
    label: def.label === false || def.label === null ? '' : (def.label ?? humanize(alias)),
    placeholder: def.placeholder ?? def.attr?.placeholder,
    message: def.message,
    required: Boolean(def.required),
    editable: typeof def.editable === 'function' ? def.editable : def.editable !== false,
    disabled: Boolean(def.disabled),
    render: def.render !== false,
    exclude: def.exclude,
    rules: normalizeRules(def.rules, def.required),
    errorMessages: { ...(def.error_messages ?? {}), ...(def.errorMessages ?? {}) },
    errorDisplay: def.checklist === true ? 'checklist' : def.errorDisplay,
    requirements: { ...(def.requirements ?? {}) },
    options: normalizeOptions(def.opts ?? def.options),
    blank: def.blank,
    config: def.config,
    fields: children,
    blueprint: def.blueprint === true,
    min: typeof def.min === 'number' ? def.min : undefined,
    max: typeof def.max === 'number' ? def.max : undefined,
    addLabel: def.addLabel,
    removeLabel: def.removeLabel,
    rowLabel: def.rowLabel,
    component: def.component,
    props: def.props,
    model: def.model,
    view: def.view,
    attr: { ...(def.attr ?? {}) },
    raw: def,
  }
}

export function normalize(input: FormoDefinition): FieldNode {
  const def = typeof (input as any)?.toSchema === 'function' ? (input as any).toSchema() : (input as FieldDef)
  return normalizeNode(def, 'form', false)
}

/**
 * A name for a field even when its label is hidden (`label: false`): for
 * accessibility labels, button texts, messages
 */
export function accessibleLabel(node: FieldNode): string {
  return node.label || humanize(node.alias)
}

/** Subforms and blueprints: nodes whose children are fields */
export function isGroupNode(node: FieldNode): boolean {
  return node.driver === 'group' || node.driver === 'form' || node.blueprint || node.fields.length > 0
}

/** Buttons: rendered, but no value */
export function isValueless(node: FieldNode): boolean {
  return node.driver === 'button' || node.driver === 'submit'
}

/** `hidden` fields (`driver: 'hidden'`, `input|hidden`): a value, nothing rendered */
export function isHidden(node: FieldNode): boolean {
  return node.driver === 'hidden' || (node.driver === 'input' && node.type === 'hidden')
}

/** Whether a group nests its fields' values under its alias (`namespaces` config, cascading) */
export function groupNamespaces(node: FieldNode, inherited: FormoConfig): boolean {
  return node.blueprint || (node.config?.namespaces ?? inherited.namespaces ?? true) !== false
}

/** `config` of a node, layered over what it inherits */
export function nodeConfig(node: FieldNode, inherited: FormoConfig): FormoConfig {
  return node.config ? { ...inherited, ...node.config } : inherited
}

/**
 * The value a field starts with when its definition has no `val` (formo-vue's driver defaults):
 * `checkbox` / `switch` → `false`, `checkboxes` and multiple selects → `[]`, `radios` → `null`,
 * a select with a blank option → `null`, a select without one → its first enabled option
 * (what a browser `<select>` selects), everything else → `''`.
 */
export function defaultValueFor(node: FieldNode): unknown {
  switch (node.driver) {
    case 'checkbox':
    case 'switch':
      return false
    case 'checkboxes':
      return []
    case 'radios':
      return null
    case 'select':
      if (isMultiple(node)) return []
      if (blankLabel(node) !== null) return null
      return firstEnabledOption(node.options)?.value ?? null
    default:
      return ''
  }
}

/** The values of one new row of a blueprint: its fields' defaults */
export function rowDefaults(blueprint: FieldNode, config: FormoConfig = {}): Record<string, any> {
  return buildInitialValues({ ...blueprint, blueprint: false, val: undefined }, config)
}

/**
 * The initial values of a form (formo-vue's `buildInitialValues`): each field's
 * `val`, or its driver's default. Groups nest (unless `namespaces: false`),
 * blueprints are arrays of rows — their `val` rows over the row defaults, else
 * `min` empty rows. A group's (or the form's) `val` object is merged in.
 * Buttons have no value.
 */
export function buildInitialValues(
  node: FieldNode,
  config: FormoConfig = {},
  out: Record<string, any> = {},
  prefix = '',
): Record<string, any> {
  const cfg = nodeConfig(node, config)

  for (const child of node.fields) {
    const path = joinPath(prefix, child.alias)
    if (isGroupNode(child)) {
      const childCfg = nodeConfig(child, cfg)
      if (child.blueprint) {
        const defaults = rowDefaults(child, childCfg)
        const rows = Array.isArray(child.val)
          ? child.val.map((row) => deepMerge(deepClone(defaults), isPlainObject(row) ? row : {}))
          : Array.from({ length: child.min ?? 0 }, () => deepClone(defaults))
        setPath(out, path, rows)
        continue
      }
      const nextPrefix = groupNamespaces(child, cfg) ? path : prefix
      buildInitialValues(child, cfg, out, nextPrefix)
      if (isPlainObject(child.val)) {
        // A group's `val` is a values object for its fields
        const target = nextPrefix ? (getPath(out, nextPrefix) ?? {}) : out
        const merged = deepMerge(target, child.val)
        if (nextPrefix) setPath(out, nextPrefix, merged)
        else Object.assign(out, merged)
      }
      continue
    }
    if (isValueless(child)) continue
    setPath(out, path, child.val !== undefined ? settleValue(child, deepClone(child.val)) : defaultValueFor(child))
  }

  // The form's own `val` (ex: `formFromModel(model, { values })`)
  if (!prefix && isPlainObject(node.val)) return deepMerge(out, node.val)
  return out
}
