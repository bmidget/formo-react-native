import type { FieldNode, FormoOption, FormoOptionGroup, FormoOptionItem, FormoOptionsInput } from '../types'
import { uiStrings } from './messages'
import { isPlainObject, toArray } from './utils'

/* -------------------------------------------------------------------------- */
/*  Options — ported from formo-vue's core/options.ts                          */
/* -------------------------------------------------------------------------- */

export function isOptionGroup(item: FormoOptionItem): item is FormoOptionGroup {
  return Array.isArray((item as FormoOptionGroup).options)
}

/**
 * Normalize any supported `opts` shape into `[{ value, label }]` / option groups.
 * Object keys are used as values (Formo: `$key => $label`), nested objects become groups,
 * bare values (`['a', 'b']`) are their own label.
 */
export function normalizeOptions(input: FormoOptionsInput | undefined | null): FormoOptionItem[] {
  if (!input) return []

  if (Array.isArray(input)) {
    return input.map((item): FormoOptionItem => {
      if (Array.isArray(item)) {
        return { value: item[0], label: String(item[1] ?? item[0]) }
      }
      if (isPlainObject(item)) {
        if (Array.isArray(item.options)) {
          return {
            ...(item as any),
            label: String(item.label ?? ''),
            options: normalizeOptions(item.options as FormoOptionsInput) as FormoOption[],
          }
        }
        if ('value' in item) {
          return { ...(item as any), label: String(item.label ?? item.value) }
        }
      }
      return { value: item, label: String(item) }
    })
  }

  if (isPlainObject(input)) {
    return Object.keys(input).map((key): FormoOptionItem => {
      const label = input[key]
      if (isPlainObject(label) || Array.isArray(label)) {
        return { label: key, options: normalizeOptions(label as FormoOptionsInput) as FormoOption[] }
      }
      return { value: key, label: String(label) }
    })
  }

  return []
}

/** All options, groups flattened. Options of a disabled group are disabled */
export function flattenOptions(items: FormoOptionItem[]): FormoOption[] {
  return items.flatMap((item) =>
    isOptionGroup(item) ? (item.disabled ? item.options.map((o) => ({ ...o, disabled: true })) : item.options) : [item],
  )
}

/** Loose equality for option values (`1` matches `'1'`) */
export function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (a === null || a === undefined || b === null || b === undefined) return false
  if (typeof a === 'object' || typeof b === 'object') return false
  return String(a) === String(b)
}

export function optionLabel(items: FormoOptionItem[], value: unknown): string | undefined {
  return flattenOptions(items).find((o) => sameValue(o.value, value))?.label
}

/* -------------------------------------------------------------------------- */
/*  Choice drivers: select, radios, checkboxes                                 */
/* -------------------------------------------------------------------------- */

/** A select with `attr.multiple`: an array value, no blank option */
export function isMultiple(node: FieldNode): boolean {
  return node.driver === 'select' && !!node.attr.multiple
}

/** The first option a browser would select by default: the first one that isn't disabled */
export function firstEnabledOption(items: FormoOptionItem[]): FormoOption | undefined {
  return flattenOptions(items).find((o) => !o.disabled)
}

/**
 * The blank option's label for single selects (`null` when the select has none):
 * `blank: 'Pick one'` → `'Pick one'`, `blank: true` → `'Select item'`
 */
export function blankLabel(node: FieldNode): string | null {
  if (isMultiple(node)) return null
  const b = node.blank
  if (b === undefined || b === false || b === null) return null
  return typeof b === 'string' && b !== '' ? b : uiStrings.selectItem
}

/** What a multiple select shows with nothing selected: the `blank` text, else `'Select items'` */
export function multiplePlaceholder(node: FieldNode): string {
  return typeof node.blank === 'string' && node.blank !== '' ? node.blank : uiStrings.selectItems
}

/**
 * The value a select settles on, like a browser `<select>`: a single select
 * without a blank option always has an option selected — when the value matches
 * none, the first enabled option. Other fields keep their value.
 */
export function settleValue(node: FieldNode, value: unknown): unknown {
  if (node.driver !== 'select' || isMultiple(node) || blankLabel(node) !== null) return value
  const flat = flattenOptions(node.options)
  if (flat.some((o) => sameValue(o.value, value))) return value
  const first = firstEnabledOption(node.options)
  return first ? first.value : value
}

/** The selected values of a choice field (radios: one, checkboxes / multiple selects: an array) */
export function selectedValues(node: FieldNode, value: unknown): unknown[] {
  if (node.driver === 'checkboxes' || isMultiple(node)) return Array.isArray(value) ? value : []
  return value === null || value === undefined || value === '' ? [] : [value]
}

export function isSelected(node: FieldNode, current: unknown, value: unknown): boolean {
  return selectedValues(node, current).some((v) => sameValue(v, value))
}

/**
 * Check / uncheck one value of a checkbox list (or multiple select). The result
 * keeps the options' order, whatever the order values were picked in.
 */
export function toggleValue(node: FieldNode, current: unknown, value: unknown, checked: boolean): unknown[] {
  const selected = selectedValues(node, current)
  return flattenOptions(node.options)
    .map((o) => o.value)
    .filter((v) => (sameValue(v, value) ? checked : selected.some((s) => sameValue(s, v))))
}

/* -------------------------------------------------------------------------- */
/*  Read-only display                                                          */
/* -------------------------------------------------------------------------- */

const OPTION_DRIVERS = new Set(['select', 'radios', 'checkboxes'])

/**
 * A value as text — what the read-only view shows (formo-vue's `display`):
 * booleans as Yes / No, choices as their option labels, lists joined with `, `.
 * An empty string for empty values.
 */
export function displayValue(node: FieldNode, value: unknown): string {
  if (typeof value === 'boolean') return value ? uiStrings.yes : uiStrings.no
  if (OPTION_DRIVERS.has(node.driver)) {
    return toArray(value)
      .filter((v) => v !== '')
      .map((v) => optionLabel(node.options, v) ?? String(v))
      .join(', ')
  }
  if (value === null || value === undefined) return ''
  return Array.isArray(value) ? value.join(', ') : String(value)
}
