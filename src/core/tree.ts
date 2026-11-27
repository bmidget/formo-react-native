import type { ErrorDisplay, FieldNode, FormoConfig } from '../types'
import { groupNamespaces, isGroupNode, nodeConfig } from './normalize'
import { getPath, isPlainObject, joinPath, toSegments } from './utils'

/**
 * The rendered shape of a form — pure TypeScript, no React. Like formo-vue's
 * `locate.ts` walk: paths follow namespaces (`address.street`), `namespaces: false`
 * groups (their fields at the parent's level) and blueprint rows (`phones[0].number`),
 * whose number comes from the values.
 */

interface TreeBase {
  node: FieldNode
  /** Path of the node (`address.street`, `phones[0].number`) — handles, errors */
  path: string
  /** Value path of the group its value lives in (`''` at the root, `phones[0]` in a row) */
  parentPath: string
  /** `config` it inherits, its own layered in */
  config: FormoConfig
  /** `exclude: true` on it or on a group around it */
  excluded: boolean
  /** Nesting depth (groups and rows count) */
  depth: number
}

export interface TreeField extends TreeBase {
  kind: 'field'
  /** The field's `errorDisplay`, else the nearest `config.errorDisplay` above it, else `first` */
  errorDisplay: ErrorDisplay
}

export interface TreeGroup extends TreeBase {
  kind: 'group'
  /** Where its fields' values live: its own path, or its parent's (`namespaces: false`) */
  childPrefix: string
  children: TreeItem[]
}

export interface TreeRow {
  index: number
  /** `phones[0]` */
  path: string
  children: TreeItem[]
}

export interface TreeBlueprint extends TreeBase {
  kind: 'blueprint'
  rows: TreeRow[]
}

export type TreeItem = TreeField | TreeGroup | TreeBlueprint

/** A field with a value (not a form / group / blueprint) */
export type FormoLeaf = TreeField

function walk(
  group: FieldNode,
  prefix: string,
  config: FormoConfig,
  excluded: boolean,
  depth: number,
  values: Record<string, any>,
): TreeItem[] {
  const cfg = nodeConfig(group, config)
  return group.fields.map((child): TreeItem => {
    const path = joinPath(prefix, child.alias)
    const childCfg = nodeConfig(child, cfg)
    const childExcluded = excluded || child.exclude === true
    const base = { node: child, path, parentPath: prefix, config: childCfg, excluded: childExcluded, depth }
    if (!isGroupNode(child)) {
      return { ...base, kind: 'field', errorDisplay: child.errorDisplay ?? childCfg.errorDisplay ?? 'first' }
    }
    if (child.blueprint) {
      const value = getPath(values, path)
      const count = Array.isArray(value) ? value.length : 0
      const rows = Array.from({ length: count }, (_, index): TreeRow => {
        const rowPath = `${path}[${index}]`
        return { index, path: rowPath, children: walk(child, rowPath, cfg, childExcluded, depth + 2, values) }
      })
      return { ...base, kind: 'blueprint', rows }
    }
    const childPrefix = groupNamespaces(child, cfg) ? path : prefix
    return { ...base, kind: 'group', childPrefix, children: walk(child, childPrefix, cfg, childExcluded, depth + 1, values) }
  })
}

/** The form's fields, subforms and blueprint rows, for these values */
export function buildTree(root: FieldNode, values: Record<string, any>, config: FormoConfig = {}): TreeItem[] {
  return walk(root, '', config, false, 0, values)
}

/** Every item of a tree, depth first (rows' items included) */
export function flattenTree(items: TreeItem[], out: TreeItem[] = []): TreeItem[] {
  for (const item of items) {
    out.push(item)
    if (item.kind === 'group') flattenTree(item.children, out)
    else if (item.kind === 'blueprint') for (const row of item.rows) flattenTree(row.children, out)
  }
  return out
}

/** Every field of a tree */
export function leavesOf(items: TreeItem[]): FormoLeaf[] {
  return flattenTree(items).filter((item): item is TreeField => item.kind === 'field')
}

/** Every subform and blueprint of a tree */
export function groupsOf(items: TreeItem[]): Array<TreeGroup | TreeBlueprint> {
  return flattenTree(items).filter((item): item is TreeGroup | TreeBlueprint => item.kind !== 'field')
}

/** Where a group's value lives: a blueprint's array, a subform's object (its parent's for `namespaces: false`) */
export function valuePathOf(item: TreeGroup | TreeBlueprint): string {
  return item.kind === 'blueprint' ? item.path : item.childPrefix
}

/* -------------------------------------------------------------------------- */
/*  Paths                                                                      */
/* -------------------------------------------------------------------------- */

/** `path` is `parent` or inside it (`address.zip`, `phones[0].number`) */
export function isUnder(path: string, parent: string): boolean {
  if (parent === '') return true
  return path === parent || path.startsWith(`${parent}.`) || path.startsWith(`${parent}[`)
}

/** The row of `blueprintPath` that `path` is in (`phones[2].number` → 2), if it's in one */
export function rowIndexIn(path: string, blueprintPath: string): number | undefined {
  const m = path.match(ROW(blueprintPath))
  if (!m || (m[2] !== '' && !/^[.[]/.test(m[2]))) return undefined
  return Number(m[1])
}

const ROW = (blueprintPath: string) => new RegExp(`^${blueprintPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\[(\\d+)\\](.*)$`)

/**
 * After removing row `index` of a blueprint, move what's stored by path for
 * the later rows up one (`phones[2].number` → `phones[1].number`) and drop the
 * removed row's entries. Returns a new record (the same one when nothing moved).
 */
export function shiftRowPaths<T>(record: Record<string, T>, blueprintPath: string, index: number): Record<string, T> {
  const re = ROW(blueprintPath)
  let changed = false
  const out: Record<string, T> = {}
  for (const [key, value] of Object.entries(record)) {
    const m = key.match(re)
    if (!m || (m[2] !== '' && !/^[.[]/.test(m[2]))) {
      out[key] = value
      continue
    }
    const row = Number(m[1])
    changed = true
    if (row === index) continue
    out[row > index ? `${blueprintPath}[${row - 1}]${m[2]}` : key] = value
  }
  return changed ? out : record
}

/**
 * A server's error key → the form path: Laravel / Inertia / Rails send
 * `phones.0.number`, Formo's paths are `phones[0].number`. `':self'` is the
 * group's own error (`address.:self` → `address`, `:self` → `''`).
 * A path the form has, as written, always wins.
 */
export function toFormPath(key: string, known: (path: string) => boolean = () => false): string {
  const p = key === ':self' ? '' : key.replace(/\.?:self$/, '')
  if (p === '' || known(p)) return p
  return toSegments(p).reduce<string>((acc, segment) => joinPath(acc, segment), '')
}

/** Flatten nested errors (`{ address: { street: '…', ':self': '…' } }`) into `{ path: messages }` */
export function flattenErrors(
  input: Record<string, unknown>,
  known: (path: string) => boolean = () => false,
  prefix = '',
  out: Record<string, string[]> = {},
): Record<string, string[]> {
  for (const [key, value] of Object.entries(input)) {
    const raw = key === ':self' ? prefix : prefix ? `${prefix}.${key}` : key
    if (isPlainObject(value)) {
      flattenErrors(value, known, raw, out)
      continue
    }
    const list = (Array.isArray(value) ? value : [value]).filter((m): m is string => typeof m === 'string' && m !== '')
    if (list.length) out[toFormPath(raw, known)] = list
  }
  return out
}
