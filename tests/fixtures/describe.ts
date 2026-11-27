import type { FormoHandle } from '../../src/types'
import type { FormoStore } from '../../src/core/store'
import type { TreeItem } from '../../src/core/tree'
import { isEditable } from '../../src/core/fields'
import { getPath, humanize, interpolate } from '../../src/core/utils'

/**
 * Everything a component can show about a handle, as plain data — compared
 * between a subscriber's snapshot and a fresh read of the state. `withValue:
 * false` leaves the value out (group / blueprint frames don't subscribe to it).
 */
export function describeHandle(h: FormoHandle, withValue = true) {
  return {
    kind: h.kind,
    path: h.path,
    label: h.node?.label,
    ...(withValue ? { value: h.value } : {}),
    error: h.error,
    errors: h.errors,
    invalid: h.invalid,
    touched: h.touched,
    required: h.required,
    editable: h.editable,
    disabled: h.disabled,
    errorDisplay: h.errorDisplay,
    checklist: h.checklist.map((i) => [i.rule, i.label, i.passed, i.message]),
    fields: h.fields ? Object.entries(h.fields).map(([alias, f]) => `${alias}:${f.path}`) : undefined,
    rows: h.rows?.map((r) => ({
      key: r.key,
      index: r.index,
      path: r.path,
      label: r.label,
      canRemove: r.canRemove,
      fields: Object.entries(r.fields).map(([alias, f]) => `${alias}:${f.path}`),
    })),
    canAdd: h.canAdd,
    canRemove: h.canRemove,
  }
}

export const describeJSON = (h: FormoHandle, withValue = true) => JSON.stringify(describeHandle(h, withValue))

/**
 * The same description, computed from the store's tree and raw state only —
 * no snapshot, handle, `fieldsOf` or `rowsOf` cache involved — so a stale
 * cache can't agree with itself.
 */
export function describeFromState(store: FormoStore, path: string, withValue = true) {
  const item = store.items.get(path)
  if (!item) throw new Error(`no item at ${path}`)
  const { node } = item
  const error = store.errors[path]
  const valuePath = item.kind === 'field' ? path : item.kind === 'blueprint' ? path : item.childPrefix
  const children = (list: TreeItem[]) => list.map((c) => `${String(c.node.alias)}:${c.path}`)
  const rowKeys: Array<string | number> = (store as any).rowKeys.get(path) ?? []
  const canRemove = item.kind === 'blueprint' ? item.rows.length > (node.min ?? 0) : undefined
  return {
    kind: item.kind,
    path,
    label: node.label,
    ...(withValue ? { value: valuePath === '' ? store.values : getPath(store.values, valuePath) } : {}),
    error,
    errors: store.allErrors[path] ?? (error ? [error] : []),
    invalid: Boolean(error),
    touched: Boolean(store.touched[path]),
    required: node.required,
    editable: item.kind === 'field' ? isEditable(item, store.values) : true,
    disabled: node.disabled,
    errorDisplay: item.kind === 'field' ? item.errorDisplay : 'first',
    checklist: (store.checklists[path] ?? []).map((i) => [i.rule, i.label, i.passed, i.message]),
    fields: item.kind === 'group' ? children(item.children) : undefined,
    rows:
      item.kind === 'blueprint'
        ? item.rows.map((row) => ({
            key: rowKeys[row.index],
            index: row.index,
            path: row.path,
            label: interpolate(node.rowLabel ?? ':label #:index', { label: node.label || humanize(node.alias), index: row.index + 1 }),
            canRemove,
            fields: children(row.children),
          }))
        : undefined,
    canAdd: item.kind === 'blueprint' ? node.max === undefined || item.rows.length < node.max : undefined,
    canRemove,
  }
}

export const describeFromStateJSON = (store: FormoStore, path: string, withValue = true) => JSON.stringify(describeFromState(store, path, withValue))
