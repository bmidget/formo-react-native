import type { ChecklistItem, ErrorDisplay, FieldNode, FormoConfig } from '../types'
import { buildInitialValues, groupNamespaces, isGroupNode, isValueless, nodeConfig, rowDefaults } from './normalize'
import { settleValue } from './options'
import { evaluateChecklist, validateFieldAll } from './rules'
import { buildTree, groupsOf, isUnder, leavesOf, valuePathOf, type FormoLeaf, type TreeItem } from './tree'
import { deepClone, deepMerge, getPath, humanize, isPlainObject, joinPath, setPath, unsetPath } from './utils'

/**
 * Form-level logic shared by `useFormo` — pure TypeScript, no React.
 */

export type { FormoLeaf } from './tree'

/**
 * Every leaf field of a form, blueprint rows included (their number comes from
 * `values` — default: the initial values). `config` cascades like formo-vue's:
 * the form's options (`useFormo(def, { config })`), then the root's `config`,
 * then each group's.
 */
export function collectLeaves(root: FieldNode, config: FormoConfig = {}, values?: Record<string, any>): FormoLeaf[] {
  return leavesOf(buildTree(root, values ?? buildInitialValues(root, config), config))
}

const parentValuesOf = (leaf: FormoLeaf, values: Record<string, any>) =>
  leaf.parentPath ? (getPath(values, leaf.parentPath) ?? {}) : values

/** `editable`, resolved (it can be a function of the values) */
export function isEditable(leaf: FormoLeaf, values: Record<string, any>): boolean {
  const e = leaf.node.editable
  if (typeof e === 'function') {
    return e({ values, parentValues: parentValuesOf(leaf, values), node: leaf.node, path: leaf.path }) !== false
  }
  return e !== false
}

/**
 * `exclude: true` on the field or a group around it — not validated, not submitted.
 * (Conditional `exclude` objects aren't supported yet)
 */
export function isExcluded(leaf: FormoLeaf): boolean {
  return leaf.excluded || leaf.node.exclude === true
}

/**
 * Settle select values like a browser `<select>` (see `settleValue`). Mutates
 * `values` and returns it.
 */
export function settleValues(leaves: FormoLeaf[], values: Record<string, any>): Record<string, any> {
  for (const leaf of leaves) {
    if (leaf.node.driver !== 'select') continue
    const current = getPath(values, leaf.path)
    const settled = settleValue(leaf.node, current)
    if (settled !== current) setPath(values, leaf.path, settled)
  }
  return values
}

/**
 * Make values fit the form: blueprint values become arrays of complete rows (the
 * row defaults under each row's own values — rows loaded from a server may lack
 * fields), recursively, and selects settle like a browser's. Mutates `values`
 * and returns it.
 */
export function fitValues(root: FieldNode, values: Record<string, any>, config: FormoConfig = {}): Record<string, any> {
  fitNode(root, values, '', config)
  return values
}

function fitNode(node: FieldNode, values: Record<string, any>, prefix: string, config: FormoConfig) {
  const cfg = nodeConfig(node, config)
  for (const child of node.fields) {
    const path = joinPath(prefix, child.alias)
    if (isGroupNode(child)) {
      if (!child.blueprint) {
        fitNode(child, values, groupNamespaces(child, cfg) ? path : prefix, cfg)
        continue
      }
      const childCfg = nodeConfig(child, cfg)
      const rows = getPath(values, path)
      const defaults = rowDefaults(child, childCfg)
      const fitted = Array.isArray(rows) ? rows.map((row) => deepMerge(deepClone(defaults), isPlainObject(row) ? row : {})) : []
      setPath(values, path, fitted)
      const rowNode = { ...child, blueprint: false }
      fitted.forEach((_, i) => fitNode(rowNode, values, `${path}[${i}]`, cfg))
      continue
    }
    if (child.driver !== 'select') continue
    const current = getPath(values, path)
    const settled = settleValue(child, current)
    if (settled !== current) setPath(values, path, settled)
  }
}

/** What a submit sends: the values without excluded fields / groups, and without buttons */
export function submittableValues(items: TreeItem[] | FormoLeaf[], values: Record<string, any>): Record<string, any> {
  const out = deepClone(values)
  const all = items as TreeItem[]
  const flat: TreeItem[] = all.some((i) => i.kind !== 'field') ? [...groupsOf(all), ...leavesOf(all)] : all
  // Deepest first, so removing a row's field never shifts another one
  for (const item of [...flat].sort((a, b) => b.path.length - a.path.length)) {
    if (item.kind === 'field') {
      if (isExcluded(item) || isValueless(item.node)) unsetPath(out, item.path)
    } else if (item.node.exclude === true && valuePathOf(item) !== '') {
      unsetPath(out, valuePathOf(item))
    }
  }
  return out
}

/** Label of a field by path, for `:other` in messages */
export function labelResolver(leaves: FormoLeaf[]): (path: string) => string {
  const byPath = new Map(leaves.map((l) => [l.path, l.node]))
  return (path) => {
    const node = byPath.get(path)
    return node?.label || humanize(path.split('.').pop() ?? path)
  }
}

/**
 * Validate every field. `first` fields stop at their first failing rule,
 * `all` / `checklist` fields collect every message. Read-only and excluded
 * fields aren't validated.
 */
export async function validateLeaves(
  leaves: FormoLeaf[],
  values: Record<string, any>,
): Promise<{ errors: Record<string, string>; allErrors: Record<string, string[]> }> {
  const labelFor = labelResolver(leaves)
  const errors: Record<string, string> = {}
  const allErrors: Record<string, string[]> = {}
  for (const leaf of leaves) {
    if (isExcluded(leaf) || !isEditable(leaf, values)) continue
    const messages = await validateFieldAll(leaf.node, getPath(values, leaf.path), values, leaf.path, {
      parentValues: parentValuesOf(leaf, values),
      labelFor,
      bails: leaf.errorDisplay === 'first',
    })
    if (messages.length) {
      errors[leaf.path] = messages[0]
      allErrors[leaf.path] = messages
    }
  }
  return { errors, allErrors }
}

/**
 * Group / blueprint rules (`rules` on a subform run against its values object,
 * on a blueprint against its array of rows) — deepest first, and only for groups
 * whose fields all passed (formo-vue's `runGroupRules`). Adds to `errors`.
 */
export async function validateGroups(
  items: TreeItem[],
  values: Record<string, any>,
  errors: Record<string, string>,
  allErrors: Record<string, string[]>,
): Promise<void> {
  const groups = groupsOf(items)
    .filter((g) => g.node.rules.length && !g.excluded)
    .sort((a, b) => b.depth - a.depth)
  const labelFor = labelResolver(leavesOf(items))
  for (const group of groups) {
    if (Object.keys(errors).some((p) => p !== group.path && isUnder(p, group.path))) continue
    const valuePath = valuePathOf(group)
    const value = valuePath === '' ? values : getPath(values, valuePath)
    const parentValues = group.parentPath ? (getPath(values, group.parentPath) ?? {}) : values
    const messages = await validateFieldAll(group.node, value, values, group.path, { parentValues, labelFor, bails: true })
    if (messages.length) {
      errors[group.path] = messages[0]
      allErrors[group.path] = messages
    }
  }
}

/** The live requirement lists of every `checklist` field, by path */
export async function evaluateChecklists(
  leaves: FormoLeaf[],
  values: Record<string, any>,
): Promise<Record<string, ChecklistItem[]>> {
  const labelFor = labelResolver(leaves)
  const out: Record<string, ChecklistItem[]> = {}
  for (const leaf of leaves) {
    if (leaf.errorDisplay !== 'checklist') continue
    out[leaf.path] = await evaluateChecklist(leaf.node, getPath(values, leaf.path), values, leaf.path, {
      parentValues: parentValuesOf(leaf, values),
      labelFor,
    })
  }
  return out
}

/**
 * The error the `errors` region shows for a field: with a checklist, only a
 * message the list doesn't already show (ex: `required`); otherwise the first one.
 */
export function visibleError(field: { error?: string; errors: string[]; errorDisplay: ErrorDisplay; checklist: ChecklistItem[] }): string | undefined {
  if (!field.error || field.errorDisplay !== 'checklist') return field.error
  const listed = new Set(field.checklist.map((item) => item.message))
  return field.errors.find((message) => !listed.has(message))
}
