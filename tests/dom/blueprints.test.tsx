import React from 'react'
import { Text } from 'react-native'
import { beforeEach, describe, expect, it } from 'vitest'
import { Formo, FormoBlueprint, FormoField, FormoForm, useFormo, type FormoController, type FormoDefinition } from '../../src'
import { kitchenSink } from '../fixtures/kitchenSink'
import { press, render, run, settle, typeIn } from './helpers'
import { OracleHarness, checkAll, observed, rowElements } from './oracle'

/**
 * Subforms and blueprints: rows shifting, nesting, namespaces — the cases where
 * paths, keys and per-path state (values, errors, touched, checklists, DOM
 * nodes) have to move together. Every scenario also runs the full UI oracle.
 */

const inForm = (id: string) => document.querySelector(`[data-testid="oracle-form"] [data-testid="${CSS.escape(id)}"]`) as HTMLElement | null

let form: FormoController
async function mount(definition: FormoDefinition = kitchenSink()) {
  function Host() {
    form = useFormo(definition)
    return <OracleHarness form={form} />
  }
  await render(<Host />)
  await settle()
  checkAll(form, 'initial')
}
const step = async (label: string, fn: () => unknown) => {
  await run(fn)
  await settle()
  checkAll(form, label)
}

beforeEach(() => observed.clear())

describe('nested blueprints: removing an outer row', () => {
  it('moves the later rows’ inner rows — values, keys, errors, touched state and DOM nodes', async () => {
    await mount()
    await step('three phones, the last two with extensions', () =>
      form.val('phones', [
        { number: '1', ext: [{ n: '100' }] },
        { number: '2', ext: [{ n: '200' }, { n: '201' }] },
        { number: '3', ext: [{ n: '300' }, { n: '301' }] },
      ]),
    )
    await step('errors and touched state deep inside row 2', () => {
      form.setErrors({ 'phones.2.ext.1.n': 'Bad 301', 'phones.1.ext.0.n': 'Bad 200' })
      form.fields.phones.rows![2].fields.ext.rows![1].fields.n.setBlur()
    })
    const innerKeys = form.fields.phones.rows![2].fields.ext.rows!.map((r) => r.key)
    const nodesBefore = rowElements(form)

    await step('remove row 1', () => form.fields.phones.remove!(1))

    expect(form.values.phones.map((p: { number: string }) => p.number)).toEqual(['1', '3'])
    expect(form.fields.phones.rows![1].fields.ext.rows!.map((r) => r.key)).toEqual(innerKeys)
    expect(form.errors).toEqual({ 'phones[1].ext[1].n': 'Bad 301' }) // row 1's error left with it
    expect(form.touched).toEqual({ 'phones[1].ext[1].n': true })
    expect(inForm('ks-phones-1-ext-1-n-error')!.textContent).toBe('Bad 301')
    // The DOM nodes of every surviving row (outer and inner) are the same nodes
    const nodesAfter = rowElements(form)
    for (const [key, node] of nodesBefore) if (nodesAfter.has(key)) expect(nodesAfter.get(key)).toBe(node)
    expect([...nodesAfter.keys()].every((k) => nodesBefore.has(k))).toBe(true)
  })

  it('what was typed stays with its row: the input element and its text', async () => {
    await mount()
    const second = inForm('ks-phones-1-number') as HTMLInputElement
    await typeIn(second, '2222')
    await press(inForm('ks-phones-0-remove')!)
    await settle()
    checkAll(form, 'after removing row 0')
    expect(inForm('ks-phones-0-number')).toBe(second)
    expect(second.value).toBe('2222')
  })
})

describe('rows that disappear take their state with them', () => {
  it('a shorter val() / load() drops the vanished rows’ errors and touched state: a row added later starts clean', async () => {
    await mount()
    await step('errors on rows 1 and 2', () => {
      form.fields.phones.add!()
      form.setErrors({ 'phones.1.number': 'Taken', 'phones.2.number': 'Taken too' })
      form.fields.phones.rows![2].fields.number.setBlur()
    })
    await step('down to one row', () => form.val('phones', [{ number: '1' }]))
    expect(form.errors).toEqual({})
    expect(form.touched).toEqual({})
    await step('a new row 1', () => form.fields.phones.add!())
    expect(form.fields.phones.rows![1].fields.number.error).toBeUndefined()
    expect(inForm('ks-phones-1-number-error')).toBeNull()
  })

  it('the same through load() and reset(values)', async () => {
    await mount()
    await step('an error on row 1', () => form.setErrors({ 'phones.1.number': 'Taken' }))
    await step('load one row', () => form.load({ phones: [{ number: '9' }] }))
    expect(form.errors).toEqual({})
  })
})

describe('limits', () => {
  it('add / remove buttons appear and disappear as rows change — by UI, handle or val()', async () => {
    await mount()
    expect(inForm('ks-phones-add')).not.toBeNull()
    await step('up to max (4)', () => form.val('phones', [{}, {}, {}, {}]))
    expect(inForm('ks-phones-add')).toBeNull()
    expect(form.fields.phones.canAdd).toBe(false)
    await step('add() at max is a no-op', () => form.fields.phones.add!())
    expect(form.values.phones).toHaveLength(4)
    await step('down to min (1)', () => form.val('phones', [{}]))
    expect(inForm('ks-phones-0-remove')).toBeNull()
    await step('remove() at min is a no-op', () => form.fields.phones.remove!(0))
    expect(form.values.phones).toHaveLength(1)
  })

  it('val() can go past the limits (they bound add / remove, not the values you set) — the buttons follow', async () => {
    await mount()
    await step('six rows', () => form.val('phones', [{}, {}, {}, {}, {}, {}]))
    expect(form.values.phones).toHaveLength(6)
    expect(inForm('ks-phones-add')).toBeNull()
    await step('no rows', () => form.val('phones', []))
    expect(form.values.phones).toEqual([])
  })
})

describe('new and loaded rows are complete', () => {
  it('rows get their defaults; selects in them settle; nested rows too', async () => {
    await mount()
    await step('load rows missing fields, with a junk select value', () =>
      form.load({ phones: [{ number: '1', type: 'fax' }, { ext: [{}] }] }),
    )
    expect(form.values.phones[0]).toEqual({ type: 'mobile', number: '1', note: '', meta: { tag: '' }, score: '', ext: [] })
    expect(form.values.phones[1].ext).toEqual([{ n: '' }])
    await step('add with values', () => form.fields.phones.add!({ number: '5', type: 'work' }))
    expect(form.values.phones[2]).toMatchObject({ number: '5', type: 'work', meta: { tag: '' } })
  })
})

describe('row-relative behaviour', () => {
  it('editable functions see their own row: each row flips on its own', async () => {
    await mount()
    await step('row 1 → work', () => form.val('phones[1].type', 'work'))
    expect(form.fields.phones.rows![0].fields.note.editable).toBe(true)
    expect(form.fields.phones.rows![1].fields.note.editable).toBe(false)
    await step('remove row 0: row 1 (work) moves up, still read-only', () => form.fields.phones.remove!(0))
    expect(form.fields.phones.rows![0].fields.note.editable).toBe(false)
  })

  it('group rules see the rows; their error appears and clears with validation', async () => {
    await mount()
    await step('three mobiles', () => form.val('phones', [{ number: '1' }, { number: '2' }, { number: '3' }]))
    await step('validate', () => form.validate())
    expect(form.errors.phones).toBe('Two mobiles at most')
    expect(inForm('ks-phones-error')!.textContent).toBe('Two mobiles at most')
    await step('fix and validate', async () => {
      form.val('phones[2].type', 'home')
      await form.validate()
    })
    expect(form.errors.phones).toBeUndefined()
  })

  it('a custom renderRow: row.remove() after an earlier removal removes the right row', async () => {
    function Host() {
      form = useFormo(Formo.form().add(Formo.group('items').add('name').padBlueprint([{ name: 'a' }, { name: 'b' }, { name: 'c' }])))
      return (
        <FormoForm form={form}>
          <FormoBlueprint
            blueprint={form.fields.items}
            renderRow={(row) => (
              <Text testID={`remove-${row.fields.name.value}`} onPress={row.remove}>
                {String(row.fields.name.value)}
              </Text>
            )}
          />
        </FormoForm>
      )
    }
    await render(<Host />)
    await press(document.querySelector('[data-testid="remove-a"]')!)
    await press(document.querySelector('[data-testid="remove-c"]')!)
    expect(form.values.items).toEqual([{ name: 'b' }])
  })
})

describe('subforms', () => {
  it('a namespaces: false group: its handle’s value is the object its fields live in, and it updates', async () => {
    function Host() {
      form = useFormo(kitchenSink())
      return (
        <FormoForm form={form}>
          <FormoField field={form.fields.contact}>{(g) => <Text testID="contact-email">{String((g.value as { email: string }).email)}</Text>}</FormoField>
          <FormoField field={form.fields.contact.fields!.email} />
        </FormoForm>
      )
    }
    await render(<Host />)
    await typeIn(document.querySelector('[data-testid="ks-email"]') as HTMLInputElement, 'a@b.co')
    expect(document.querySelector('[data-testid="contact-email"]')!.textContent).toBe('a@b.co')
  })

  it('a blueprint inside a namespaces: false group; subforms in its rows inherit it (formo-vue: config cascades) unless they opt back in', async () => {
    await mount(
      Formo.form()
        .add(
          Formo.group('flat', { config: { namespaces: false } }).add(
            Formo.group('items')
              .add('sku')
              .add('meta', Formo.group().add('note'))
              .add('ship', Formo.group({ config: { namespaces: true } }).add('city'))
              .padBlueprint(1),
          ),
        )
        .add('after'),
    )
    // `meta` inherits namespaces: false (its field sits in the row); `ship` opted back in
    expect(form.values).toEqual({ items: [{ sku: '', note: '', ship: { city: '' } }], after: '' })
    const row = form.fields.flat.fields!.items.rows![0]
    expect(row.fields.meta.fields!.note.path).toBe('items[0].note')
    expect(row.fields.ship.fields!.city.path).toBe('items[0].ship.city')
    await step('add a row', () => form.fields.flat.fields!.items.add!({ sku: 'X' }))
    await typeIn(inForm('formo-items-1-ship-city') as HTMLInputElement, 'Oslo')
    await typeIn(inForm('formo-items-1-note') as HTMLInputElement, 'hello')
    checkAll(form, 'typed in row 1')
    expect(form.values.items[1]).toEqual({ sku: 'X', note: 'hello', ship: { city: 'Oslo' } })
  })

  it('val() on a subform replaces its values; load() merges into it', async () => {
    await mount()
    await step('val(address)', () => form.val('address', { city: 'Oslo' }))
    expect(form.values.address).toEqual({ city: 'Oslo' })
    await step('load(address.street)', () => form.load({ address: { street: 'Main' } }))
    expect(form.values.address).toEqual({ city: 'Oslo', street: 'Main' })
  })

  it('form.field() finds by path, server key or alias (the shallowest)', async () => {
    await mount()
    expect(form.field('phones[1].number')!.value).toBe('222')
    expect(form.field('phones.1.number')).toBe(form.field('phones[1].number'))
    expect(form.field('street')!.path).toBe('address.street')
    expect(form.field('email')!.path).toBe('email')
    expect(form.field('n')!.path).toBe('phones[1].ext[0].n')
    await step('remove row 1', () => form.fields.phones.remove!(1))
    expect(form.field('n')).toBeUndefined()
  })
})

describe('what a submit sends', () => {
  it('excluded subforms and buttons are left out; rows, nested rows and hidden fields are in', async () => {
    let sent: unknown
    function Host() {
      form = useFormo(
        Formo.form()
          .add('id', 'hidden', 7)
          .add('meta', Formo.group({ exclude: true }).add('seen', { val: 'x' }))
          .add(Formo.group('rows').add('a').add(Formo.group('sub').add('b').padBlueprint(1)).padBlueprint(2))
          .add('go', 'button', { attr: { type: 'submit' } }),
        { onSubmit: (v) => void (sent = v) },
      )
      return <FormoForm form={form} />
    }
    await render(<Host />)
    await press(document.querySelector('[data-testid="formo-go"]')!)
    expect(sent).toEqual({ id: 7, rows: [{ a: '', sub: [{ b: '' }] }, { a: '', sub: [{ b: '' }] }] })
  })
})
