import type { ChecklistItem, FieldNode, RuleContext, RuleFn, RuleSpec } from '../types'
import type { StandardSchemaLike } from '../schema/spec'
import { requirementMessages, validationMessages } from './messages'
import { getPath, humanize, interpolate, isEmptyValue, isPlainObject, toArray } from './utils'

/* -------------------------------------------------------------------------- */
/*  Parsing                                                                    */
/* -------------------------------------------------------------------------- */

/** A rule after shape-normalization */
export interface ParsedRule {
  name: string
  params: unknown[]
  /** Inline implementation (function rules, schemas) */
  fn?: RuleFn
  /** Message used when it fails (wins over the built-in one) */
  message?: string
  /** Requirement text for checklists */
  label?: string
}

function isStandardSchema(value: unknown): value is StandardSchemaLike {
  return !!value && (typeof value === 'object' || typeof value === 'function') && '~standard' in (value as object)
}

/** `'min:3'` → `{ name: 'min', params: ['3'] }` (only the first `:` separates — regexes keep theirs) */
function parseRuleString(str: string): ParsedRule {
  const idx = str.indexOf(':')
  if (idx === -1) return { name: str.trim(), params: [] }
  return { name: str.slice(0, idx).trim(), params: str.slice(idx + 1).split(',') }
}

const schemaRule = (schema: StandardSchemaLike): RuleFn => async (value) => {
  const result = (await schema['~standard'].validate(value)) as { issues?: Array<{ message: string }> }
  return result && Array.isArray(result.issues) && result.issues.length ? result.issues[0].message : true
}

/** Any notation formo-vue accepts → parsed rules */
export function parseRule(spec: RuleSpec): ParsedRule[] {
  if (typeof spec === 'string') {
    return spec
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean)
      .map(parseRuleString)
  }
  if (typeof spec === 'function') return [{ name: spec.name || 'custom', params: [], fn: spec as RuleFn }]
  if (isStandardSchema(spec)) return [{ name: 'schema', params: [], fn: schemaRule(spec) }]
  if (Array.isArray(spec)) {
    const [rule, params = []] = spec
    const list = toArray(params as unknown[])
    if (typeof rule === 'function') return [{ name: rule.name || 'custom', params: list, fn: rule }]
    return [{ name: String(rule), params: list }]
  }
  if (isPlainObject(spec) && 'rule' in spec) {
    const { rule, params = [], message, label } = spec as { rule: string | RuleFn; params?: unknown[]; message?: string; label?: string }
    if (typeof rule === 'function') return [{ name: rule.name || 'custom', params, fn: rule, message, label }]
    return [{ name: String(rule), params, message, label }]
  }
  if (isPlainObject(spec)) {
    // VeeValidate object notation: { required: true, min: 3, between: [1, 10] }
    const out: ParsedRule[] = []
    for (const [name, value] of Object.entries(spec)) {
      if (value === false || value === undefined || value === null) continue
      if (typeof value === 'function') {
        out.push({ name, params: [], fn: value as RuleFn })
        continue
      }
      out.push({ name, params: value === true ? [] : Array.isArray(value) ? value : [value] })
    }
    return out
  }
  return []
}

export function parseRules(specs: RuleSpec[]): ParsedRule[] {
  return specs.flatMap(parseRule)
}

/* -------------------------------------------------------------------------- */
/*  Built-in rules                                                             */
/* -------------------------------------------------------------------------- */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function toRegExp(value: unknown): RegExp {
  if (value instanceof RegExp) return value
  const str = String(value ?? '')
  const m = str.match(/^\/(.*)\/([a-z]*)$/s)
  return m ? new RegExp(m[1], m[2]) : new RegExp(str)
}

/** String length rules check every element of an array (VeeValidate) */
const eachString = (v: unknown, test: (s: string) => boolean) => (Array.isArray(v) ? v.every((x) => test(String(x ?? ''))) : test(String(v)))

/**
 * Built-in rules. Names follow formo-vue (VeeValidate + Laravel).
 * Every rule except `required` and `accepted` passes on empty values.
 */
export const builtinRules: Record<string, (value: unknown, params: unknown[], ctx: RuleContext) => boolean> = {
  required: (v) => !isEmptyValue(v) && v !== false,
  not_empty: (v) => !isEmptyValue(v),
  accepted: (v) => v === true || v === 1 || ['1', 'yes', 'on', 'true'].includes(String(v ?? '').toLowerCase()),
  email: (v) => isEmptyValue(v) || EMAIL_RE.test(String(v)),
  min: (v, p) => isEmptyValue(v) || eachString(v, (s) => s.length >= Number(p[0])),
  max: (v, p) => isEmptyValue(v) || eachString(v, (s) => s.length <= Number(p[0])),
  numeric: (v) => isEmptyValue(v) || !Number.isNaN(Number(v)),
  integer: (v) => isEmptyValue(v) || /^-?\d+$/.test(String(v)),
  digits: (v, p) => isEmptyValue(v) || new RegExp(`^\\d{${Number(p[0])}}$`).test(String(v)),
  min_value: (v, p) => isEmptyValue(v) || Number(v) >= Number(p[0]),
  max_value: (v, p) => isEmptyValue(v) || Number(v) <= Number(p[0]),
  regex: (v, p) => isEmptyValue(v) || eachString(v, (s) => toRegExp(p[0]).test(s)),
  alpha_dash: (v) => isEmptyValue(v) || eachString(v, (s) => /^[\p{L}\p{N}_-]*$/u.test(s)),
  /** The value (or every value of a list) is one of the params */
  one_of: (v, p) => isEmptyValue(v) || toArray(v).every((x) => p.flat().some((o) => String(o) === String(x))),
  not_one_of: (v, p) => isEmptyValue(v) || toArray(v).every((x) => !p.flat().some((o) => String(o) === String(x))),
  /** `confirmed:@password` — equal to another field */
  confirmed: (v, p) => (isEmptyValue(v) && isEmptyValue(p[0])) || String(v ?? '') === String(p[0] ?? ''),
  matches: (v, p) => String(v ?? '') === String(p[0] ?? ''),
  /** At least N items (checkboxes, multiple selects) */
  min_items: (v, p) => isEmptyValue(v) || toArray(v).length >= Number(p[0]),
  max_items: (v, p) => isEmptyValue(v) || toArray(v).length <= Number(p[0]),
  /** Laravel `Password::mixedCase()`, `letters()`, `numbers()`, `symbols()` */
  mixed_case: (v) => isEmptyValue(v) || (/\p{Lu}/u.test(String(v)) && /\p{Ll}/u.test(String(v))),
  letters: (v) => isEmptyValue(v) || /\p{L}/u.test(String(v)),
  numbers: (v) => isEmptyValue(v) || /\p{N}/u.test(String(v)),
  symbols: (v) => isEmptyValue(v) || /[\p{Z}\p{S}\p{P}]/u.test(String(v)),
}

/** Rules implied by the field being required — not listed in checklists (unless labelled) */
const IMPLIED = new Set(['required', 'not_empty'])

/* -------------------------------------------------------------------------- */
/*  Running                                                                    */
/* -------------------------------------------------------------------------- */

export interface ValidateOptions {
  /** Values of the field's group (`@ref` params resolve here first). Default: from `path` */
  parentValues?: Record<string, any>
  /** Label of another field, for `:other` in messages (`confirmed:@password`). Default: humanized path */
  labelFor?: (path: string) => string
}

function parentPathOf(path: string): string {
  const idx = path.lastIndexOf('.')
  return idx === -1 ? '' : path.slice(0, idx)
}

function makeContext(values: Record<string, any>, path: string, opts: ValidateOptions): RuleContext {
  const parentPath = parentPathOf(path)
  const parentValues = opts.parentValues ?? (parentPath ? (getPath(values, parentPath) ?? {}) : values)
  return { values, parentValues, path }
}

/** `@other_field` params become that field's value, relative to the group first */
function substitute(param: unknown, ctx: RuleContext): unknown {
  if (typeof param !== 'string' || !param.startsWith('@') || param.length < 2) return param
  const ref = param.slice(1)
  const relative = getPath(ctx.parentValues, ref)
  return relative !== undefined ? relative : getPath(ctx.values, ref)
}

function fieldLabel(node: FieldNode): string {
  return node.label || humanize(node.alias)
}

/** Everything a message can use: `:field`, `:value`, `:param1`…, `:params`, `:other` */
function messageParams(rule: ParsedRule, node: FieldNode, value: unknown, ctx: RuleContext, opts: ValidateOptions) {
  const labelFor = opts.labelFor ?? ((p: string) => humanize(p.split('.').pop() ?? p))
  const shown = rule.params.map((p) => (typeof p === 'string' && p.startsWith('@') ? labelFor(resolveRefPath(p.slice(1), ctx)) : p))
  const params: Record<string, unknown> = { params: shown }
  shown.forEach((p, i) => (params[`param${i + 1}`] = p))
  if (rule.name === 'confirmed' || rule.name === 'matches') {
    const ref = rule.params.find((p) => typeof p === 'string') as string | undefined
    params.other = ref ? labelFor(resolveRefPath(ref.replace(/^@/, ''), ctx)) : ''
  }
  return { ...params, value: Array.isArray(value) ? value.join(', ') : value, field: fieldLabel(node), attribute: fieldLabel(node) }
}

/** The full path of an `@ref` (the sibling's path when it exists in the group) */
function resolveRefPath(ref: string, ctx: RuleContext): string {
  const parent = parentPathOf(ctx.path)
  return parent && getPath(ctx.parentValues, ref) !== undefined ? `${parent}.${ref}` : ref
}

/** The message for a failed rule: the rule's own `message`, `errorMessages[rule]`, the built-in one, its label */
function buildMessage(rule: ParsedRule, node: FieldNode, value: unknown, ctx: RuleContext, opts: ValidateOptions): string {
  const params = messageParams(rule, node, value, ctx, opts)
  const explicit = rule.message || node.errorMessages[rule.name]
  if (explicit) return interpolate(explicit, params)
  const builtin = validationMessages[rule.name]
  if (builtin) return interpolate(builtin, params)
  // A custom rule with a checklist label says more than ":field is invalid"
  if (rule.label) return interpolate(rule.label, params)
  return interpolate(validationMessages.default, params)
}

/** Requirement text for a checklist line (`null` when none is known) */
function buildRequirement(rule: ParsedRule, node: FieldNode, value: unknown, ctx: RuleContext, opts: ValidateOptions): string | null {
  const text = rule.label || node.requirements[rule.name] || requirementMessages[rule.name]
  return text ? interpolate(text, messageParams(rule, node, value, ctx, opts)) : null
}

/** Run one rule. `message` is set when it fails. Unknown rule names pass */
async function runRule(
  rule: ParsedRule,
  node: FieldNode,
  value: unknown,
  ctx: RuleContext,
  opts: ValidateOptions,
): Promise<{ passed: boolean; message?: string }> {
  const fn = rule.fn ?? builtinRules[rule.name]
  if (!fn) return { passed: true }
  const params = rule.params.map((p) => substitute(p, ctx))
  const result = await fn(value, params, ctx)
  if (result === true || result === undefined) return { passed: true }
  const message = typeof result === 'string' ? result : buildMessage(rule, node, value, ctx, opts)
  return { passed: false, message }
}

/**
 * Every failing message of a field. `bails` (default `true`) stops at the first
 * one — fields showing `all` errors or a checklist run every rule.
 */
export async function validateFieldAll(
  node: FieldNode,
  value: unknown,
  values: Record<string, any>,
  path: string,
  opts: ValidateOptions & { bails?: boolean } = {},
): Promise<string[]> {
  if (node.editable === false) return []
  const ctx = makeContext(values, path, opts)
  const errors: string[] = []
  for (const rule of parseRules(node.rules)) {
    const { passed, message } = await runRule(rule, node, value, ctx, opts)
    if (passed) continue
    errors.push(message!)
    if (opts.bails !== false) break
  }
  return errors
}

/** The first failing message of a field (`undefined` when it's valid) */
export async function validateField(
  node: FieldNode,
  value: unknown,
  values: Record<string, any>,
  path: string,
  opts: ValidateOptions = {},
): Promise<string | undefined> {
  const [first] = await validateFieldAll(node, value, values, path, { ...opts, bails: true })
  return first
}

/**
 * Evaluate every rule independently for a checklist. Empty values meet no
 * requirement (rules normally pass on empty values). `required` is left out
 * unless it has a label — it's implied by the required marker.
 */
export async function evaluateChecklist(
  node: FieldNode,
  value: unknown,
  values: Record<string, any>,
  path: string,
  opts: ValidateOptions = {},
): Promise<ChecklistItem[]> {
  const ctx = makeContext(values, path, opts)
  const empty = isEmptyValue(value)
  const items: ChecklistItem[] = []

  for (const rule of parseRules(node.rules)) {
    const implied = IMPLIED.has(rule.name)
    if (implied && !rule.label && !node.requirements[rule.name]) continue

    let passed: boolean
    let message: string
    if (empty && !implied) {
      passed = false
      message = buildMessage(rule, node, value, ctx, opts)
    } else {
      const result = await runRule(rule, node, value, ctx, opts)
      passed = result.passed
      message = result.message ?? buildMessage(rule, node, value, ctx, opts)
    }
    const label = buildRequirement(rule, node, value, ctx, opts) ?? message
    items.push({ rule: rule.name, label, passed, message })
  }

  return items
}
