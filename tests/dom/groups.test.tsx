import React from 'react'
import { Text, View } from 'react-native'
import { describe, expect, it } from 'vitest'
import { Formo, FormoBlueprint, FormoField, FormoForm, FormoGroup, FormoInput, FormoErrors, fromLaravel, useFormo } from '../../src'
import type { FormoController } from '../../src'
import { byRole, oneByRole, press, render, run, text, typeIn } from './helpers'
import { makeHarness } from './harness'

const inputs = () => [...document.querySelectorAll('input')] as HTMLInputElement[]
const groupNamed = (name: string) => byRole('group').find((g) => g.getAttribute('aria-label') === name)!
const inputsIn = (el: Element) => [...el.querySelectorAll('input')] as HTMLInputElement[]

const profile = () =>
  Formo.form({ alias: 'profile' })
    .add('name', { required: true })
    .add('address', Formo.form({ message: 'Where we ship' }).add('street').add('zip', { rules: 'digits:5' }))
    .add(Formo.group('contact', { label: 'Contact (not namespaced)', config: { namespaces: false } }).add('email', 'input|email'))
    .add(
      Formo.group('phones', { min: 1, max: 3, addLabel: 'Add phone', rowLabel: 'Phone :index' })
        .addGroup('type', 'select', { mobile: 'Mobile', home: 'Home' }, 'mobile')
        .add('number', 'input|tel', { required: true })
        .padBlueprint([{ number: '111' }, { type: 'home', number: '222' }]),
    )

describe('subforms', () => {
  it('render as a titled frame around their fields; values nest (unless namespaces: false)', async () => {
    const { Harness, latest } = makeHarness()
    await render(<Harness def={profile()} />)
    const address = groupNamed('Address')
    expect(address.textContent).toContain('Where we ship')
    expect(address.textContent).toContain('Street')
    expect(groupNamed('Contact (not namespaced)').textContent).toContain('Email')

    await typeIn(inputsIn(address)[1], '12345')
    expect(latest.form!.values.address).toEqual({ street: '', zip: '12345' })
    await typeIn(inputsIn(groupNamed('Contact (not namespaced)'))[0], 'a@b.co')
    expect(latest.form!.values.email).toBe('a@b.co')
    expect(latest.form!.values.contact).toBeUndefined()
  })

  it('handles nest like formo-vue; form.field() finds by path or alias', async () => {
    const { Harness, latest } = makeHarness()
    await render(<Harness def={profile()} />)
    const form = latest.form!
    expect(form.fields.address.kind).toBe('group')
    expect(form.fields.address.fields!.zip.path).toBe('address.zip')
    expect(form.fields.contact.fields!.email.path).toBe('email')
    expect(form.field('address.zip')).toBe(form.fields.address.fields!.zip)
    expect(form.field('zip')!.path).toBe('address.zip')
    expect(form.field('phones.1.number')!.value).toBe('222')
    expect(form.field('nope')).toBeUndefined()
  })

  it('field errors inside subforms, and renderFields for your own layout inside the frame', async () => {
    function Custom() {
      const form = useFormo(profile())
      ;(globalThis as any).form = form
      return (
        <FormoForm form={form}>
          <FormoGroup
            group={form.fields.address}
            renderFields={(group) => (
              <View>
                <Text>custom address layout</Text>
                <FormoInput field={group.fields!.zip} />
                <FormoErrors field={group.fields!.zip} />
              </View>
            )}
          />
        </FormoForm>
      )
    }
    await render(<Custom />)
    const form = () => (globalThis as any).form as FormoController
    expect(text()).toContain('custom address layout')
    expect(text()).toContain('Where we ship')
    await typeIn(inputs()[0], '12')
    await run(() => form().validate())
    expect(oneByRole('alert').textContent).toBe('Zip must be 5 digits')
  })
})

describe('blueprints', () => {
  it('rows with headings, add up to max, remove down to min', async () => {
    const { Harness, latest } = makeHarness()
    await render(<Harness def={profile()} />)
    const phones = () => groupNamed('Phones')
    expect(phones().textContent).toContain('Phone 1')
    expect(phones().textContent).toContain('Phone 2')
    expect(latest.form!.values.phones).toEqual([
      { type: 'mobile', number: '111' },
      { type: 'home', number: '222' },
    ])

    await press(oneByRole('button', '+ Add phone'))
    expect(latest.form!.values.phones).toHaveLength(3)
    expect(latest.form!.values.phones[2]).toEqual({ type: 'mobile', number: '' })
    // max: 3 — no more add button
    expect(byRole('button', '+ Add phone')).toHaveLength(0)
    expect(latest.form!.fields.phones.canAdd).toBe(false)

    await press(byRole('button').find((b) => b.getAttribute('aria-label') === 'Remove Phone 1')!)
    await press(byRole('button').find((b) => b.getAttribute('aria-label') === 'Remove Phone 1')!)
    expect(latest.form!.values.phones).toEqual([{ type: 'mobile', number: '' }])
    // min: 1 — no remove buttons left
    expect(byRole('button').filter((b) => b.getAttribute('aria-label')?.startsWith('Remove'))).toHaveLength(0)
    latest.form!.fields.phones.remove!(0)
    expect(latest.form!.values.phones).toHaveLength(1)
  })

  it('keys are stable: removing a row keeps the other rows’ inputs (and what was typed in them)', async () => {
    const { Harness, latest } = makeHarness()
    await render(<Harness def={profile()} />)
    const keysBefore = latest.form!.fields.phones.rows!.map((r) => r.key)
    const second = inputsIn(groupNamed('Phones'))[1]
    expect(second.value).toBe('222')
    await typeIn(second, '2223')

    await run(() => latest.form!.fields.phones.rows![0].remove())
    expect(document.body.contains(second)).toBe(true)
    expect(second.value).toBe('2223')
    expect(latest.form!.fields.phones.rows!.map((r) => r.key)).toEqual([keysBefore[1]])
    expect(latest.form!.values.phones).toEqual([{ type: 'home', number: '2223' }])
  })

  it('errors move with their row when an earlier row is removed', async () => {
    const { Harness, latest } = makeHarness()
    await render(<Harness def={profile()} options={{ initialValues: { name: 'Ann', phones: [{ number: '1' }, { number: '' }, { number: '3' }] } }} />)
    await run(() => latest.form!.submit())
    expect(latest.form!.errors).toEqual({ 'phones[1].number': 'Number is required' })

    await run(() => latest.form!.fields.phones.remove!(0))
    expect(latest.form!.errors).toEqual({ 'phones[0].number': 'Number is required' })
    expect(latest.form!.fields.phones.rows![0].fields.number.error).toBe('Number is required')

    await run(() => latest.form!.fields.phones.remove!(0))
    expect(latest.form!.errors).toEqual({})
  })

  it('group rules run on the rows once they pass; the error shows on the blueprint', async () => {
    const { Harness, latest } = makeHarness()
    const def = Formo.form().add(
      Formo.group('phones', {
        rules: [(rows: Array<{ type: string }>) => rows.filter((r) => r.type === 'mobile').length <= 1 || 'Only one mobile number, please'],
      })
        .addGroup('type', 'select', { mobile: 'Mobile', home: 'Home' }, 'mobile')
        .padBlueprint(2),
    )
    await render(<Harness def={def} />)
    await run(() => latest.form!.submit())
    expect(latest.form!.errors).toEqual({ phones: 'Only one mobile number, please' })
    expect(groupNamed('Phones').textContent).toContain('Only one mobile number, please')
  })

  it('recursive: a blueprint inside a row, a subform inside a row', async () => {
    const { Harness, latest } = makeHarness()
    const def = Formo.form().add(
      Formo.group('orders', { rowLabel: 'Order :index', addLabel: 'Add order' })
        .add('ref')
        .add('ship', Formo.group().add('city'))
        .add(Formo.group('items', { addLabel: 'Add item', rowLabel: 'Item :index' }).add('sku').padBlueprint(0))
        .padBlueprint(1),
    )
    await render(<Harness def={def} />)
    await press(oneByRole('button', '+ Add item'))
    await press(oneByRole('button', '+ Add item'))
    await press(oneByRole('button', '+ Add order'))
    expect(latest.form!.values.orders).toEqual([
      { ref: '', ship: { city: '' }, items: [{ sku: '' }, { sku: '' }] },
      { ref: '', ship: { city: '' }, items: [] },
    ])
    const sku = latest.form!.fields.orders.rows![0].fields.items.rows![1].fields.sku
    expect(sku.path).toBe('orders[0].items[1].sku')
    await run(() => sku.setValue('B-2'))
    expect(latest.form!.values.orders[0].items[1].sku).toBe('B-2')
    expect(groupNamed('Ship')).toBeTruthy()
  })

  it('your own markup for the whole thing through <FormoField> children: rows, add, canAdd', async () => {
    function Education() {
      const form = useFormo(Formo.form().add(Formo.group('education').add('school', { required: true }).padBlueprint(0)))
      ;(globalThis as any).form = form
      return (
        <FormoForm form={form}>
          <FormoField field={form.fields.education}>
            {({ rows, add, canAdd }) => (
              <View>
                {canAdd ? <Text role="button" onPress={() => add!()}>{'new school'}</Text> : null}
                {rows!.map((row) => (
                  <View key={row.key}>
                    <Text>{`row ${row.index}`}</Text>
                    <FormoInput field={row.fields.school} />
                  </View>
                ))}
              </View>
            )}
          </FormoField>
        </FormoForm>
      )
    }
    await render(<Education />)
    await press(oneByRole('button', 'new school'))
    await typeIn(inputs()[0], 'MIT')
    expect(((globalThis as any).form as FormoController).values).toEqual({ education: [{ school: 'MIT' }] })
    expect(text()).toContain('row 0')
  })

  it('renderRow lays out each row inside the default row frame', async () => {
    function Rows() {
      const form = useFormo(profile())
      return (
        <FormoForm form={form}>
          <FormoBlueprint blueprint={form.fields.phones} renderRow={(row) => <Text>{`#${row.index}: ${String(row.fields.number.value)}`}</Text>} />
        </FormoForm>
      )
    }
    await render(<Rows />)
    expect(text()).toContain('#0: 111')
    expect(text()).toContain('#1: 222')
    expect(text()).toContain('+ Add phone')
  })
})

describe('server errors and model forms', () => {
  it('setErrors maps Laravel keys (phones.0.number), nested objects and :self', async () => {
    const { Harness, latest } = makeHarness()
    await render(<Harness def={profile()} />)
    await run(() =>
      latest.form!.setErrors({ 'phones.1.number': ['Already taken'], address: { zip: 'Unknown zip', ':self': 'Cannot ship there' }, ':self': 'Please try again' }),
    )
    expect(latest.form!.errors).toEqual({
      'phones[1].number': 'Already taken',
      'address.zip': 'Unknown zip',
      address: 'Cannot ship there',
      '': 'Please try again',
    })
    const alerts = byRole('alert').map((a) => a.textContent)
    expect(alerts).toEqual(['Please try again', 'Cannot ship there', 'Unknown zip', 'Already taken'])
  })

  it('Laravel phones.*.number → rows with a hidden id, loaded from values, submitted with the id', async () => {
    const { Harness, latest } = makeHarness()
    let submitted: unknown
    const def = Formo.fromModel(
      fromLaravel({ rules: { name: 'required|string', 'phones': 'array|min:1', 'phones.*.id': 'integer', 'phones.*.number': 'required|string' } }),
      { values: { name: 'Ann', phones: [{ id: 7, number: '555' }] } },
    ).add('save', 'button', { label: 'Save', attr: { type: 'submit' } })
    await render(<Harness def={def} options={{ onSubmit: (v) => (submitted = v) }} />)
    // the hidden id renders nothing
    expect(inputs().map((i) => i.value)).toEqual(['Ann', '555'])
    await press(oneByRole('button', '+ Add another'))
    await typeIn(inputs()[2], '556')
    await press(oneByRole('button', 'Save'))
    expect(submitted).toEqual({ name: 'Ann', phones: [{ id: 7, number: '555' }, { id: '', number: '556' }] })
  })
})
