import { describe, expect, it } from 'vitest'
import { Formo } from '../src/core/builder'
import { fitValues, submittableValues, validateGroups, validateLeaves } from '../src/core/fields'
import { buildInitialValues, normalize } from '../src/core/normalize'
import { buildTree, flattenErrors, flattenTree, leavesOf, shiftRowPaths, toFormPath } from '../src/core/tree'
import { formFromModel } from '../src/schema/form'
import { fromLaravel } from '../src/schema'
import type { FieldDef } from '../src/types'

const phones = () =>
  Formo.group('phones', { blueprint: true, min: 1, max: 3 })
    .addGroup('type', 'select', { mobile: 'Mobile', home: 'Home' }, 'mobile')
    .add('number', 'input|tel', { required: true })

describe('builder', () => {
  it('a form added to a form is a subform with the given alias', () => {
    const root = normalize(Formo.form('user').add('address', Formo.form().add('street')))
    expect(root.fields[0]).toMatchObject({ alias: 'address', driver: 'group' })
    expect(buildInitialValues(root)).toEqual({ address: { street: '' } })
  })

  it('padBlueprint(count | rows) makes a group repeatable; addGroup adds an options field', () => {
    const schema = phones().padBlueprint([{ number: '555' }]).toSchema()
    expect(schema).toMatchObject({ alias: 'phones', driver: 'group', blueprint: true, val: [{ number: '555' }] })
    expect(Formo.group('x').add('a').padBlueprint(2).toSchema().val).toEqual([{}, {}])
    expect((schema.fields as FieldDef[])[0]).toMatchObject({ alias: 'type', driver: 'select', val: 'mobile' })
  })
})

describe('initial values (formo-vue values.ts)', () => {
  it('groups nest, namespaces: false keeps values at the parent level (cascading), buttons have none', () => {
    const root = normalize(
      Formo.form()
        .add('name')
        .add('address', Formo.form().add('street').add('geo', Formo.group().add('lat')))
        .add(Formo.group('contact', { config: { namespaces: false } }).add('email').add('more', Formo.group().add('fax')))
        .add('save', 'button'),
    )
    expect(buildInitialValues(root)).toEqual({ name: '', address: { street: '', geo: { lat: '' } }, email: '', fax: '' })
  })

  it('blueprints: `val` rows over the row defaults, else `min` empty rows; padBlueprint(0) starts empty', () => {
    expect(buildInitialValues(normalize(Formo.form().add(phones())))).toEqual({ phones: [{ type: 'mobile', number: '' }] })
    expect(buildInitialValues(normalize(Formo.form().add(phones().padBlueprint([{ number: '1' }, { type: 'home' }]))))).toEqual({
      phones: [
        { type: 'mobile', number: '1' },
        { type: 'home', number: '' },
      ],
    })
    expect(buildInitialValues(normalize(Formo.form().add(phones().padBlueprint(0))))).toEqual({ phones: [] })
  })

  it('recursive: blueprints in rows, groups in rows', () => {
    const root = normalize({
      fields: {
        orders: {
          blueprint: true,
          min: 1,
          fields: { ref: 'text', ship: { fields: { city: 'text' } }, items: { blueprint: true, min: 2, fields: { sku: 'text', qty: { val: 1 } } } },
        },
      },
    } as FieldDef)
    expect(buildInitialValues(root)).toEqual({
      orders: [{ ref: '', ship: { city: '' }, items: [{ sku: '', qty: 1 }, { sku: '', qty: 1 }] }],
    })
  })

  it("a group's `val` and the form's `val` are merged in (formFromModel values)", () => {
    const root = normalize({ val: { name: 'Ann' }, fields: { name: 'text', address: { val: { zip: '12345' }, fields: { zip: 'text', city: 'text' } } } } as FieldDef)
    expect(buildInitialValues(root)).toEqual({ name: 'Ann', address: { zip: '12345', city: '' } })

    const spec = formFromModel(fromLaravel({ rules: { 'phones.*.id': 'integer', 'phones.*.number': 'required|string' } }), {
      values: { phones: [{ id: 3, number: '555' }] },
    })
    expect(buildInitialValues(normalize(spec as FieldDef))).toEqual({ phones: [{ id: 3, number: '555' }] })
  })
})

describe('buildTree', () => {
  const root = normalize(
    Formo.form({ config: { errorDisplay: 'all' } })
      .add('address', Formo.form().add('zip'))
      .add(Formo.group('contact', { config: { namespaces: false, errorDisplay: 'checklist' } }).add('email'))
      .add(Formo.group('orders', { blueprint: true }).add('ref').add(Formo.group('items', { blueprint: true }).add('sku'))),
  )
  const values = { address: { zip: '' }, email: '', orders: [{ ref: '', items: [{ sku: '' }, { sku: '' }] }, { ref: '', items: [] }] }
  const items = flattenTree(buildTree(root, values))

  it('paths follow namespaces and rows (rows counted from the values)', () => {
    expect(items.map((i) => `${i.kind}:${i.path}`)).toEqual([
      'group:address',
      'field:address.zip',
      'group:contact',
      'field:email',
      'blueprint:orders',
      'field:orders[0].ref',
      'blueprint:orders[0].items',
      'field:orders[0].items[0].sku',
      'field:orders[0].items[1].sku',
      'field:orders[1].ref',
      'blueprint:orders[1].items',
    ])
  })

  it('rows know their group values path; config cascades into groups and rows', () => {
    const sku = leavesOf(buildTree(root, values)).find((l) => l.path === 'orders[0].items[1].sku')!
    expect(sku.parentPath).toBe('orders[0].items[1]')
    expect(sku.errorDisplay).toBe('all')
    expect(leavesOf(buildTree(root, values)).find((l) => l.path === 'email')!.errorDisplay).toBe('checklist')
  })
})

describe('paths', () => {
  it('shiftRowPaths moves later rows up, drops the removed one, leaves look-alikes alone', () => {
    const errors = {
      'phones[0].number': 'a',
      'phones[1].number': 'b',
      'phones[1].ext[0].n': 'b2',
      'phones[2].number': 'c',
      'phones[10]': 'k',
      phones: 'group',
      phones2: 'other',
      'phonesX[1]': 'other',
    }
    expect(shiftRowPaths(errors, 'phones', 1)).toEqual({
      'phones[0].number': 'a',
      'phones[1].number': 'c',
      'phones[9]': 'k',
      phones: 'group',
      phones2: 'other',
      'phonesX[1]': 'other',
    })
    const same = { a: 1 }
    expect(shiftRowPaths(same, 'phones', 0)).toBe(same)
    expect(shiftRowPaths({ 'o[0].items[1].sku': 1, 'o[0].items[2].sku': 2 }, 'o[0].items', 1)).toEqual({ 'o[0].items[1].sku': 2 })
  })

  it('server error keys: phones.0.number → phones[0].number, :self, nested objects', () => {
    expect(toFormPath('phones.0.number')).toBe('phones[0].number')
    expect(toFormPath('address.:self')).toBe('address')
    expect(toFormPath(':self')).toBe('')
    expect(toFormPath('odd.0', (p) => p === 'odd.0')).toBe('odd.0')
    expect(flattenErrors({ address: { zip: 'Bad zip', ':self': 'Bad address' }, 'phones.1.number': ['Taken', 'Too short'], ok: '' })).toEqual({
      'address.zip': ['Bad zip'],
      address: ['Bad address'],
      'phones[1].number': ['Taken', 'Too short'],
    })
  })
})

describe('fitValues', () => {
  it('completes rows loaded without every field, settles selects in rows, recursively', () => {
    const root = normalize({
      fields: { phones: { blueprint: true, fields: { type: { driver: 'select', opts: ['mobile', 'home'] }, number: 'text', ext: { blueprint: true, fields: { n: 'text' } } } } },
    } as FieldDef)
    expect(fitValues(root, { phones: [{ number: '1' }, { type: 'fax', ext: [{}] }] })).toEqual({
      phones: [
        { type: 'mobile', number: '1', ext: [] },
        { type: 'mobile', number: '', ext: [{ n: '' }] },
      ],
    })
    expect(fitValues(root, { phones: null })).toEqual({ phones: [] })
  })
})

describe('submittableValues', () => {
  it('drops buttons and excluded fields / groups; keeps hidden fields', () => {
    const root = normalize(
      Formo.form()
        .add('id', 'hidden', 7)
        .add('meta', Formo.group({ exclude: true }).add('seen'))
        .add(Formo.group('rows', { blueprint: true }).add('a').add('b', { exclude: true }))
        .add('save', 'button'),
    )
    const values = { id: 7, meta: { seen: 'x' }, rows: [{ a: 1, b: 2 }, { a: 3, b: 4 }], save: '' }
    expect(submittableValues(buildTree(root, values), values)).toEqual({ id: 7, rows: [{ a: 1 }, { a: 3 }] })
  })
})

describe('validateGroups', () => {
  const def = () =>
    Formo.form()
      .add(
        phones()
          .set('rules', [(rows: Array<{ type: string }>) => rows.filter((r) => r.type === 'mobile').length <= 1 || 'Only one mobile number, please'])
          .padBlueprint([{ type: 'mobile', number: '1' }, { type: 'mobile', number: '' }]),
      )
      .add('address', Formo.form({ rules: [(a: { zip: string; city: string }) => !!a.zip || !!a.city || 'Give a zip or a city'] }).add('zip').add('city'))

  it('run against the group value once its fields pass; errors at the group path', async () => {
    const root = normalize(def())
    const values = buildInitialValues(root)
    const tree = buildTree(root, values)
    const first = await validateLeaves(leavesOf(tree), values)
    await validateGroups(tree, values, first.errors, first.allErrors)
    // a row field fails: the phones rule waits; the address rule runs
    expect(first.errors).toEqual({ 'phones[1].number': 'Number is required', address: 'Give a zip or a city' })

    values.phones[1].number = '2'
    values.address.city = 'Oslo'
    const second = await validateLeaves(leavesOf(tree), values)
    await validateGroups(tree, values, second.errors, second.allErrors)
    expect(second.errors).toEqual({ phones: 'Only one mobile number, please' })
  })
})
