import React, { useState } from 'react'
import { Text } from 'react-native'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  Formo,
  FormoField,
  FormoForm,
  FormoInput,
  formoTestID,
  useFormo,
  useFormoState,
  type FormoController,
  type FormoDefinition,
  type UseFormoOptions,
} from '../../src'
import { kitchenSink } from '../fixtures/kitchenSink'
import { press, render, run, settle, typeIn } from './helpers'
import { OracleHarness, checkAll, observed } from './oracle'

/**
 * Every kind of change reaches everything that shows it — checked with the UI
 * oracle (every hook subscriber, every control on both rendering surfaces)
 * after each step. One test per way state can change, so a failure names it.
 */

const byTestID = (id: string) => document.querySelector(`[data-testid="oracle-form"] [data-testid="${CSS.escape(id)}"]`) as HTMLElement
const tick = () => new Promise((r) => setTimeout(r, 0))

let form: FormoController
async function mount(definition: FormoDefinition = kitchenSink(), options?: UseFormoOptions) {
  function Host() {
    form = useFormo(definition, options)
    return <OracleHarness form={form} />
  }
  await render(<Host />)
  await settle()
  checkAll(form, 'initial render')
}
const step = async (label: string, fn: () => unknown) => {
  await run(fn)
  await settle()
  checkAll(form, label)
}

beforeEach(() => observed.clear())

describe('every way state can change reaches what shows it', () => {
  it('typing and pressing (UI)', async () => {
    await mount()
    await typeIn(byTestID('ks-name') as HTMLInputElement, 'Ann')
    checkAll(form, 'typing')
    await typeIn(byTestID('ks-phones-1-number') as HTMLInputElement, '999')
    checkAll(form, 'typing in a row')
    await press(byTestID('ks-plan-option-1'))
    await press(byTestID('ks-toppings-option-2'))
    await press(byTestID('ks-locked'))
    await press(byTestID('ks-rating'))
    await settle()
    checkAll(form, 'pressing choices, a custom control')
  })

  it('val() on a field, a subform, a blueprint, the whole form', async () => {
    await mount()
    await step('val(field)', () => form.val('address.city', 'Oslo'))
    await step('val(select with junk) settles', () => form.val('color', 'purple'))
    expect(form.values.color).toBe('red')
    await step('val(subform)', () => form.val('address', { street: 'Main', city: '', geo: { lat: '1' } }))
    await step('val(blueprint)', () => form.val('phones', [{ number: '1' }, { number: '2', ext: [{ n: '1' }, { n: '2' }] }, { type: 'work' }]))
    await step('val(whole form)', () => form.val('', { ...form.values, name: 'Whole' }))
    expect(form.values.name).toBe('Whole')
  })

  it('load(), reset(), reset(values)', async () => {
    await mount()
    await step('load', () => form.load({ name: 'L', phones: [{ number: '9' }], address: { city: 'X' } }))
    await step('reset()', () => form.reset())
    // formo-vue: reset(values) is the given values over the initial ones
    await step('reset(partial)', () => form.reset({ name: 'R' }))
    expect(form.values).toMatchObject({ name: 'R', color: 'red', address: { street: '', city: '', geo: { lat: '' } } })
    expect(form.values.phones).toHaveLength(2)
  })

  it('setErrors (flat, nested, server keys, :self), validate(), and typing after errors', async () => {
    await mount()
    await step('setErrors', () =>
      form.setErrors({
        name: 'Taken',
        'phones.1.number': ['Bad', 'Worse'],
        address: { city: 'Unknown', ':self': 'Cannot ship' },
        toppings: ['One', 'Two'],
        ':self': 'Try again',
      }),
    )
    await step('validate', () => form.validate())
    await typeIn(byTestID('ks-name') as HTMLInputElement, 'Ann')
    checkAll(form, 'typing keeps errors until the next validation')
    expect(form.errors.name).toBe('Name is required')
    await step('validate again', () => form.validate())
    expect(form.errors.name).toBeUndefined()
    await step('setErrors({}) clears', () => form.setErrors({}))
  })

  it('submitting is visible while the handler runs; double submits run it once', async () => {
    let release!: () => void
    let calls = 0
    const def = Formo.form().add('name', { val: 'Ann' }).add('save', 'button', { attr: { type: 'submit' } })
    let seen: boolean[] = []
    function Status({ f }: { f: FormoController }) {
      const submitting = useFormoState(f, (s) => s.submitting)
      seen.push(submitting)
      return <Text testID="status">{String(submitting)}</Text>
    }
    function Host() {
      form = useFormo(def, { onSubmit: () => ((calls += 1), new Promise<void>((r) => (release = r))) })
      return (
        <>
          <OracleHarness form={form} />
          <Status f={form} />
        </>
      )
    }
    await render(<Host />)
    seen = []
    let first!: Promise<boolean>
    let second!: Promise<boolean>
    await run(() => {
      first = form.submit()
      second = form.submit()
    })
    await settle()
    expect(first).toBe(second)
    checkAll(form, 'while submitting')
    expect(document.querySelector('[data-testid="status"]')!.textContent).toBe('true')
    await run(async () => {
      release()
      await first
    })
    await settle()
    checkAll(form, 'after submitting')
    expect(calls).toBe(1)
    expect(form.outcome?.result).toBe('success')
    expect(seen.at(-1)).toBe(false)
  })

  it('setBlur / touched', async () => {
    await mount()
    await step('setBlur', () => form.fields.name.setBlur())
    await step('setBlur in a row', () => form.fields.phones.rows![1].fields.number.setBlur())
    expect(form.touched).toEqual({ name: true, 'phones[1].number': true })
  })

  it('rows: add / remove through handles and buttons', async () => {
    await mount()
    await step('add (handle)', () => form.fields.phones.add!({ number: '3' }))
    await press(byTestID('ks-phones-2-ext-add'))
    await settle()
    checkAll(form, 'add (button, nested)')
    await press(byTestID('ks-phones-0-remove'))
    await settle()
    checkAll(form, 'remove (button)')
    await step('remove (handle)', () => form.fields.phones.remove!(0))
  })

  it('editable functions: form-wide and row-relative', async () => {
    await mount()
    await step('locked → nickname and rating read-only', () => form.val('locked', true))
    expect(byTestID('ks-rating').textContent).toBe('readonly:1')
    await step('a row type → that row’s note and score flip', () => form.val('phones[0].type', 'work'))
    await step('the other row', () => form.val('phones[1].type', 'work'))
    await step('unlock', () => form.val('locked', false))
  })

  it('checklists: own rules and a cross-field @ref (async results)', async () => {
    await mount()
    await typeIn(byTestID('ks-confirm') as HTMLInputElement, 'abc1')
    await settle()
    checkAll(form, 'confirm typed')
    await typeIn(byTestID('ks-password') as HTMLInputElement, 'abc1')
    await settle()
    checkAll(form, 'password typed: confirm’s checklist follows')
    expect(form.store.checklists.confirm[0].passed).toBe(true)
  })

  it('a new definition (same component, same store) and new initialValues', async () => {
    let setLabel!: (label: string) => void
    let setInitial!: (v: Record<string, unknown>) => void
    function Host() {
      const [label, set] = useState('Name')
      const [initialValues, si] = useState<Record<string, unknown>>({ name: 'Ann' })
      setLabel = set
      setInitial = si
      form = useFormo({ fields: { name: { label }, city: {} } }, { initialValues })
      return <OracleHarness form={form} />
    }
    await render(<Host />)
    await settle()
    checkAll(form, 'initial')
    await typeIn(byTestID('formo-city') as HTMLInputElement, 'Oslo')
    await step('relabel', () => setLabel('Full name'))
    expect(form.values.city).toBe('Oslo')
    await step('new initialValues: dirty follows the new baseline', () => setInitial({ name: 'Ann', city: 'Oslo' }))
    expect(form.dirty).toBe(false)
  })
})

describe('async results land in order', () => {
  it('a slow checklist result for an old value never overwrites a newer one', async () => {
    const resolvers: Array<() => void> = []
    const slow = async (value: string) => {
      await new Promise<void>((r) => resolvers.push(r))
      return value.length >= 3
    }
    await mount(Formo.form().add('code', { checklist: true, rules: [{ rule: slow, label: '3+ characters' }] }))
    await typeIn(byTestID('formo-code') as HTMLInputElement, 'abc') // run 2 (run 1: the initial evaluation)
    await typeIn(byTestID('formo-code') as HTMLInputElement, 'a') // run 3
    // The newest finishes first, then the older ones
    await run(async () => {
      resolvers.at(-1)!()
      await tick()
      resolvers.slice(0, -1).forEach((r) => r())
      await tick()
    })
    await settle()
    expect(form.store.checklists.code.map((i) => i.passed)).toEqual([false])
    checkAll(form, 'after out-of-order results')
  })
})

describe('subscriptions are cleaned up', () => {
  it('unmounting removes every listener; remounting the same controller shows its state', async () => {
    let show!: (v: boolean) => void
    const definition = kitchenSink()
    function Host() {
      const [visible, set] = useState(true)
      show = set
      form = useFormo(definition)
      return visible ? <OracleHarness form={form} /> : null
    }
    await render(<Host />)
    await settle()
    const listeners = () => [...((form.store as any).listeners as Map<string, Set<unknown>>).values()].reduce((n, s) => n + s.size, 0)
    const all = () => ((form.store as any).allListeners as Set<unknown>).size
    expect(listeners()).toBeGreaterThan(0)
    await run(() => show(false))
    expect(listeners()).toBe(0)
    expect(all()).toBe(0)
    await run(() => form.val('name', 'While hidden'))
    await run(() => form.fields.phones.add!())
    await run(() => show(true))
    await settle()
    checkAll(form, 'remounted')
  })
})

describe('several forms, several places', () => {
  it('two forms on one screen are independent', async () => {
    let a!: FormoController
    let b!: FormoController
    const renders = { a: 0, b: 0 }
    function Count({ f, name }: { f: FormoController; name: 'a' | 'b' }) {
      useFormoState(f, (s) => s.values.x)
      renders[name]++
      return null
    }
    function Host() {
      a = useFormo(Formo.form('a').add('x'))
      b = useFormo(Formo.form('b').add('x'))
      return (
        <>
          <FormoForm form={a} />
          <FormoForm form={b} />
          <Count f={a} name="a" />
          <Count f={b} name="b" />
        </>
      )
    }
    await render(<Host />)
    const before = { ...renders }
    await typeIn(document.querySelector('[data-testid="a-x"]') as HTMLInputElement, 'only a')
    expect(a.values.x).toBe('only a')
    expect(b.values.x).toBe('')
    expect(renders.b).toBe(before.b)
    expect(renders.a).toBeGreaterThan(before.a)
  })

  it('controls work outside <FormoForm>, and one field shown twice stays in sync', async () => {
    function Host() {
      form = useFormo(Formo.form().add('email'))
      return (
        <>
          <FormoInput field={form.fields.email} testID="first" />
          <FormoInput field={form.fields.email} testID="second" />
          <FormoField field={form.fields.email}>{(f) => <Text testID="third">{String(f.value)}</Text>}</FormoField>
        </>
      )
    }
    await render(<Host />)
    await typeIn(document.querySelector('[data-testid="first"]') as HTMLInputElement, 'a@b.co')
    expect((document.querySelector('[data-testid="second"]') as HTMLInputElement).value).toBe('a@b.co')
    expect(document.querySelector('[data-testid="third"]')!.textContent).toBe('a@b.co')
  })
})

describe('identity contracts (what memoization relies on)', () => {
  it('handles, fields objects, rows and snapshots keep their identity until what they hold changes', async () => {
    await mount()
    const name = form.fields.name
    const fields = form.fields
    const rows = form.fields.phones.rows!
    const snapshot = form.store.snapshot('address.city')
    await typeIn(byTestID('ks-name') as HTMLInputElement, 'Ann')
    expect(form.fields).toBe(fields)
    expect(form.fields.name).toBe(name)
    expect(form.fields.phones.rows).toBe(rows)
    expect(form.store.snapshot('address.city')).toBe(snapshot)
    await run(() => form.fields.phones.add!())
    // Rows whose heading, path, fields and `canRemove` didn't change keep their handle
    expect(form.fields.phones.rows![0]).toBe(rows[0])
    expect(form.fields.phones.rows![1]).toBe(rows[1])
    expect(formoTestID(form.fields.phones.rows![2].fields.number)).toBe('ks-phones-2-number')
    // Down to `min` (1): `canRemove` flips — the remaining row gets a new handle
    await run(() => form.fields.phones.remove!(2))
    await run(() => form.fields.phones.remove!(1))
    const last = form.fields.phones.rows![0]
    expect(last.canRemove).toBe(false)
    expect(last).not.toBe(rows[0])
    expect(last.key).toBe(rows[0].key)
  })
})
