import { describe, expect, it } from 'vitest'
import { buildInitialValues, normalize } from '../src/core/normalize'
import {
  blankLabel,
  displayValue,
  flattenOptions,
  multiplePlaceholder,
  normalizeOptions,
  sameValue,
  settleValue,
  toggleValue,
} from '../src/core/options'

const field = (def: Record<string, unknown>) => normalize({ fields: [{ alias: 'f', ...def }] }).fields[0]

describe('opts — every formo-vue shape', () => {
  it('bare values are their own label (value type kept)', () => {
    expect(normalizeOptions(['a', 'b'])).toEqual([
      { value: 'a', label: 'a' },
      { value: 'b', label: 'b' },
    ])
    expect(normalizeOptions([1, 2])).toEqual([
      { value: 1, label: '1' },
      { value: 2, label: '2' },
    ])
  })

  it('objects (value => label), tuples, option objects with extra keys', () => {
    expect(normalizeOptions({ r: 'Red', g: 'Green' })).toEqual([
      { value: 'r', label: 'Red' },
      { value: 'g', label: 'Green' },
    ])
    expect(normalizeOptions([[1, 'One']])).toEqual([{ value: 1, label: 'One' }])
    expect(normalizeOptions([{ value: 2, label: 'Two', disabled: true, icon: 'x' }])).toEqual([
      { value: 2, label: 'Two', disabled: true, icon: 'x' },
    ])
    // runtime leniency beyond the types: a missing label is the value
    expect(normalizeOptions([{ value: 3 } as any])).toEqual([{ value: 3, label: '3' }])
  })

  it('nested objects and { label, options } become groups; disabled groups disable their options', () => {
    const items = normalizeOptions({ Exercise: { run: 'Running' }, movie: 'Movie' })
    expect(items).toEqual([{ label: 'Exercise', options: [{ value: 'run', label: 'Running' }] }, { value: 'movie', label: 'Movie' }])
    const flat = flattenOptions(normalizeOptions([{ label: 'Old', disabled: true, options: ['x'] } as any, 'y']))
    expect(flat).toEqual([
      { value: 'x', label: 'x', disabled: true },
      { value: 'y', label: 'y' },
    ])
  })

  it('`options` is an alias of `opts`, and the node keeps them normalized', () => {
    expect(field({ driver: 'radios', options: ['a'] }).options).toEqual([{ value: 'a', label: 'a' }])
  })

  it('sameValue is loose on scalars only', () => {
    expect(sameValue(1, '1')).toBe(true)
    expect(sameValue(null, '')).toBe(false)
    expect(sameValue({}, {})).toBe(false)
  })
})

describe('select — blank, browser default, multiple', () => {
  it('blank labels: "Select item" by default, the given text otherwise; none for multiple', () => {
    expect(blankLabel(field({ driver: 'select', blank: true }))).toBe('Select item')
    expect(blankLabel(field({ driver: 'select', blank: 'Pick one' }))).toBe('Pick one')
    expect(blankLabel(field({ driver: 'select' }))).toBeNull()
    expect(blankLabel(field({ driver: 'select', blank: true, attr: { multiple: true } }))).toBeNull()
    expect(multiplePlaceholder(field({ driver: 'select', attr: { multiple: true } }))).toBe('Select items')
    expect(multiplePlaceholder(field({ driver: 'select', blank: 'Choose tags', attr: { multiple: true } }))).toBe('Choose tags')
  })

  it('initial values follow the drivers (formo-vue) — a select without blank starts on its first enabled option', () => {
    const node = normalize({
      fields: {
        size: { driver: 'select', opts: [{ value: 's', label: 'S', disabled: true }, 'm', 'l'] },
        color: { driver: 'select', opts: ['red'], blank: true },
        tags: { driver: 'select', opts: ['a'], attr: { multiple: true } },
        empty: { driver: 'select' },
        plan: { driver: 'radios', opts: ['free'] },
        toppings: { driver: 'checkboxes', opts: ['ham'] },
        terms: 'checkbox',
        ok: 'bool',
        name: 'text',
      },
    })
    expect(buildInitialValues(node)).toEqual({
      size: 'm',
      color: null,
      tags: [],
      empty: null,
      plan: null,
      toppings: [],
      terms: false,
      ok: false,
      name: '',
    })
  })

  it('a `val` matching no option settles on the first enabled option (no blank only)', () => {
    const noBlank = field({ driver: 'select', opts: { a: 'A', b: 'B' } })
    expect(settleValue(noBlank, 'b')).toBe('b')
    expect(settleValue(noBlank, 'zzz')).toBe('a')
    expect(settleValue(noBlank, null)).toBe('a')
    expect(settleValue(field({ driver: 'select', opts: ['a'], blank: true }), 'zzz')).toBe('zzz')
    expect(buildInitialValues(normalize({ fields: { s: { driver: 'select', opts: [1, 2], val: 9 } } }))).toEqual({ s: 1 })
  })
})

describe('choices', () => {
  it('toggleValue keeps the options order whatever the click order', () => {
    const node = field({ driver: 'checkboxes', opts: ['a', 'b', 'c'] })
    let value: unknown = []
    value = toggleValue(node, value, 'c', true)
    value = toggleValue(node, value, 'a', true)
    expect(value).toEqual(['a', 'c'])
    expect(toggleValue(node, value, 'a', false)).toEqual(['c'])
    // a non-array value counts as nothing checked
    expect(toggleValue(node, 'oops', 'b', true)).toEqual(['b'])
  })

  it('toggleValue keeps numbers numbers', () => {
    const node = field({ driver: 'checkboxes', opts: [[1, 'One'], [2, 'Two']] })
    expect(toggleValue(node, ['2'], 1, true)).toEqual([1, 2])
  })
})

describe('displayValue (read-only view)', () => {
  it('option labels, Yes / No, lists, empty', () => {
    expect(displayValue(field({ driver: 'select', opts: { run: 'Running' } }), 'run')).toBe('Running')
    expect(displayValue(field({ driver: 'checkboxes', opts: { a: 'Apple', b: 'Banana' } }), ['a', 'b'])).toBe('Apple, Banana')
    expect(displayValue(field({ driver: 'radios', opts: ['x'] }), null)).toBe('')
    expect(displayValue(field({ driver: 'radios', opts: ['x'] }), 'unknown')).toBe('unknown')
    expect(displayValue(field({ driver: 'checkbox' }), true)).toBe('Yes')
    expect(displayValue(field({ driver: 'switch' }), false)).toBe('No')
    expect(displayValue(field({}), 'Ann')).toBe('Ann')
    expect(displayValue(field({}), ['a', 'b'])).toBe('a, b')
    expect(displayValue(field({}), undefined)).toBe('')
  })
})
