import React, { Profiler, useState } from 'react'
import { Text } from 'react-native'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  Formo,
  FormoButton,
  FormoField,
  FormoFieldList,
  FormoForm,
  FormoGroup,
  FormoInput,
  useFormo,
  useFormoState,
  useFormoValue,
  type FormoController,
  type FormoControlProps,
} from '../../src'
import { press, oneByRole, render, RENDERS, run, typeIn } from './helpers'

/**
 * Render-count budgets: a keystroke re-renders the field typed into — not the
 * other fields, not the lists, not the screen around the form.
 */

const renders: Record<string, number> = {}
beforeEach(() => {
  for (const key of Object.keys(renders)) delete renders[key]
})
const count = (key: string) => (renders[key] = (renders[key] ?? 0) + 1)

/** A control that counts its renders */
function Probe({ field }: FormoControlProps) {
  count(field.path)
  return <Text>{String(field.value ?? '')}</Text>
}
/** A text input that counts its renders */
function CountedInput({ field }: FormoControlProps) {
  count(field.path)
  return <FormoInput field={field} />
}

let latest: FormoController
function Screen({ def, extra }: { def: any; extra?: React.ReactNode }) {
  count('screen')
  latest = useFormo(def)
  return (
    <>
      <FormoForm form={latest} />
      {extra}
    </>
  )
}

const snapshot = () => ({ ...renders })
const changedSince = (before: Record<string, number>) =>
  Object.keys(renders)
    .filter((k) => renders[k] !== before[k])
    .sort()
const inputOf = (i = 0) => document.querySelectorAll('input')[i] as HTMLInputElement

describe('keystrokes', () => {
  it('typing into 1 of 500 fields re-renders that field only — not the 499 others, not the screen', async () => {
    const def = Formo.form().add('typed', { component: CountedInput })
    for (let i = 0; i < 499; i++) def.add(`f${i}`, { component: Probe })
    await render(<Screen def={def} />)
    const before = snapshot()
    for (let i = 1; i <= 5; i++) await typeIn(inputOf(), 'x'.repeat(i))
    expect(changedSince(before)).toEqual(['typed'])
    expect(renders.typed - before.typed).toBe(5 * RENDERS)
    expect(latest.values.typed).toBe('xxxxx')
  })

  it('inside subforms and blueprint rows: siblings, other groups and other rows stay put', async () => {
    const def = Formo.form()
      .add('address', Formo.form().add('street', { component: CountedInput }).add('zip', { component: Probe }))
      .add('billing', Formo.form().add('street', { component: Probe }))
      .add(Formo.group('phones').add('number', { component: CountedInput }).add('ext', { component: Probe }).padBlueprint(3))
    await render(<Screen def={def} />)
    let before = snapshot()
    await typeIn(inputOf(0), 'Main St')
    expect(changedSince(before)).toEqual(['address.street'])

    before = snapshot()
    await typeIn(inputOf(2), '555')
    expect(changedSince(before)).toEqual(['phones[1].number'])
    expect(latest.values.phones[1].number).toBe('555')
  })

  it('adding a row renders the new row only; removing one re-renders only the rows after it (their paths shift)', async () => {
    const def = Formo.form().add(Formo.group('rows', { addLabel: 'Add' }).add('a', { component: Probe }).padBlueprint(4))
    await render(<Screen def={def} />)
    let before = snapshot()
    await press(oneByRole('button', '+ Add'))
    expect(changedSince(before)).toEqual(['rows[4].a'])

    before = snapshot()
    await run(() => latest.fields.rows.remove!(2))
    expect(changedSince(before)).toEqual(['rows[2].a', 'rows[3].a'])
  })

  it('fields with an editable function re-render only when it flips', async () => {
    const def = Formo.form()
      .add('locked', 'checkbox')
      .add('name', { component: CountedInput })
      .add('watcher', { component: Probe, editable: ({ values }: { values: Record<string, any> }) => !values.locked })
    await render(<Screen def={def} />)
    let before = snapshot()
    await typeIn(inputOf(0), 'Ann')
    expect(changedSince(before)).toEqual(['name'])
    before = snapshot()
    await run(() => latest.val('locked', true))
    // the watcher is read-only now: its read-only view replaces the probe
    expect(document.body.textContent).toContain('Watcher—')
  })
})

describe('unrelated screen re-renders', () => {
  let bump: () => void = () => {}
  let form: FormoController
  function Host({ mode, label = 'Name' }: { mode: 'stable' | 'inline-initialValues' | 'inline-definition' | 'inline-builder'; label?: string }) {
    const [n, setN] = useState(0)
    bump = () => setN((x) => x + 1)
    form =
      mode === 'stable'
        ? useFormo(stableDef)
        : mode === 'inline-initialValues'
          ? useFormo(stableDef, { initialValues: { name: 'Ann' } })
          : mode === 'inline-definition'
            ? useFormo({ fields: { name: { label, component: Probe, rules: [['regex', [/^[a-z]*$/]]] }, email: { component: Probe } } })
            : useFormo(Formo.form().add('name', { label, component: Probe }).add('email', { component: Probe }))
    return (
      <>
        <Text>{`screen ${n}`}</Text>
        <FormoForm form={form} />
      </>
    )
  }
  const stableDef = Formo.form().add('name', { component: Probe }).add('email', { component: Probe })

  for (const mode of ['stable', 'inline-initialValues', 'inline-definition', 'inline-builder'] as const) {
    it(`${mode}: no rebuild, no notification, no field re-render`, async () => {
      await render(<Host mode={mode} />)
      let notified = 0
      form.store.subscribeAll(() => notified++)
      const tree = form.store.tree
      const before = snapshot()
      for (let i = 0; i < 3; i++) await run(() => bump())
      expect(notified).toBe(0)
      expect(form.store.tree).toBe(tree)
      expect(changedSince(before)).toEqual([])
    })
  }

  it('an inline definition whose content changed does rebuild (same component, same store)', async () => {
    let setLabel: (label: string) => void = () => {}
    let current: FormoController
    function Relabel() {
      const [label, set] = useState('Name')
      setLabel = set
      current = useFormo({ fields: { name: { label }, email: {} } })
      return <FormoForm form={current} />
    }
    await render(<Relabel />)
    const store = current!.store
    const tree = store.tree
    await typeIn(inputOf(0), 'typed')
    await run(() => setLabel('Full name'))
    expect(current!.store).toBe(store)
    expect(store.tree).not.toBe(tree)
    expect(store.root.fields[0].label).toBe('Full name')
    expect(document.body.textContent).toContain('Full name')
    expect(current!.values.name).toBe('typed') // what was typed survives the rebuild
  })
})

describe('frames', () => {
  it("typing inside a subform doesn't re-render its frame (title, help, error) or its field list", async () => {
    function Host() {
      const form = useFormo(Formo.form().add('address', Formo.form().add('street', { component: CountedInput }).add('zip')))
      latest = form
      return (
        <FormoForm form={form}>
          <FormoGroup
            group={form.fields.address}
            renderFields={(group) => {
              count('address-frame')
              return <FormoFieldList fields={group.fields} />
            }}
          />
        </FormoForm>
      )
    }
    await render(<Host />)
    const before = snapshot()
    await typeIn(inputOf(0), 'Main St')
    await typeIn(inputOf(1), '12345')
    expect(changedSince(before)).toEqual(['address.street'])
    expect(latest.values.address).toEqual({ street: 'Main St', zip: '12345' })
  })
})

describe('reading form state', () => {
  it('useFormoState re-renders only when the selected value changes', async () => {
    function Dirty({ form }: { form: FormoController }) {
      const dirty = useFormoState(form, (s) => s.dirty)
      count('dirty-badge')
      return <Text>{dirty ? 'unsaved' : 'saved'}</Text>
    }
    function Host() {
      const form = useFormo(Formo.form().add('name', { component: CountedInput }))
      latest = form
      return (
        <>
          <FormoForm form={form} />
          <Dirty form={form} />
        </>
      )
    }
    await render(<Host />)
    const before = snapshot()
    await typeIn(inputOf(), 'A')
    await typeIn(inputOf(), 'An')
    await typeIn(inputOf(), 'Ann')
    expect(renders['dirty-badge'] - before['dirty-badge']).toBe(1 * RENDERS) // saved → unsaved, once
    expect(document.body.textContent).toContain('unsaved')
  })

  it('useFormoValue re-renders for its path only', async () => {
    function Greeting({ form }: { form: FormoController }) {
      const name = useFormoValue<string>(form, 'name')
      count('greeting')
      return <Text>{`Hello ${name}`}</Text>
    }
    function Host() {
      const form = useFormo(Formo.form().add('name').add('city'))
      latest = form
      return (
        <>
          <FormoForm form={form} />
          <Greeting form={form} />
        </>
      )
    }
    await render(<Host />)
    const before = snapshot()
    await typeIn(inputOf(1), 'Oslo')
    expect(renders.greeting).toBe(before.greeting)
    await typeIn(inputOf(0), 'Ann')
    expect(renders.greeting - before.greeting).toBe(1 * RENDERS)
    expect(document.body.textContent).toContain('Hello Ann')
  })

  it('the controller is one stable object; the screen renders once; the submit button re-renders for submitting only', async () => {
    const seen = new Set<FormoController>()
    let buttonCommits = 0
    function Host() {
      count('host')
      const form = useFormo(Formo.form().add('name', { component: CountedInput }).add('go', 'button', { label: 'Go', attr: { type: 'submit' } }))
      seen.add(form)
      latest = form
      return (
        <FormoForm form={form}>
          <FormoField field={form.fields.name} />
          <Profiler id="button" onRender={() => buttonCommits++}>
            <FormoButton field={form.fields.go} />
          </Profiler>
        </FormoForm>
      )
    }
    await render(<Host />)
    buttonCommits = 0
    await typeIn(inputOf(), 'A')
    await typeIn(inputOf(), 'Ann')
    expect(seen.size).toBe(1)
    expect(renders.host).toBe(1 * RENDERS)
    expect(buttonCommits).toBe(0)
    await press(oneByRole('button', 'Go'))
    expect(buttonCommits).toBe(2) // submitting: true, then false
    expect(renders.host).toBe(1 * RENDERS)
  })
})
