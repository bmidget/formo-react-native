import React from 'react'
import { Text } from 'react-native'
import { describe, expect, it } from 'vitest'
import { FormoForm, type FormoControlProps, type FormoReadOnlyProps } from '../../src'
import { byRole, oneByRole, render, run, text } from './helpers'
import { makeHarness } from './harness'

function Stars({ field }: FormoControlProps) {
  return <Text>{`editable stars: ${String(field.value)}`}</Text>
}
Stars.readOnly = ({ field, text }: FormoReadOnlyProps) => <Text>{`★ ${String(field.value)} (${text})`}</Text>

function Plain({ field }: FormoControlProps) {
  return <Text>{`plain control: ${String(field.value)}`}</Text>
}

describe('read-only fields (editable: false)', () => {
  it('show their value as text: option labels, Yes / No, lists, — when empty', async () => {
    await render(
      <FormoForm
        form={{
          fields: {
            hobby: { driver: 'select', opts: { run: 'Running' }, val: 'run', editable: false },
            plan: { driver: 'radios', opts: { pro: 'Pro' }, val: 'pro', editable: false },
            tags: { driver: 'checkboxes', opts: { a: 'Apple', b: 'Banana' }, val: ['a', 'b'], editable: false },
            terms: { driver: 'checkbox', label: 'Terms', val: true, editable: false },
            news: { driver: 'switch', val: false, editable: false },
            nickname: { editable: false, required: true },
          },
        }}
      />,
    )
    // no controls at all
    expect(byRole('combobox')).toHaveLength(0)
    expect(byRole('radio')).toHaveLength(0)
    expect(byRole('checkbox')).toHaveLength(0)
    expect(byRole('switch')).toHaveLength(0)
    expect(document.querySelectorAll('input')).toHaveLength(0)

    const t = text()
    expect(t).toContain('HobbyRunning')
    expect(t).toContain('PlanPro')
    expect(t).toContain('TagsApple, Banana')
    // the checkbox's label moves above the value
    expect(t).toContain('TermsYes')
    expect(t).toContain('NewsNo')
    // no required marker on read-only fields
    expect(t).toContain('Nickname—')
  })

  it('a custom component that implements readOnly shows its own read-only view', async () => {
    await render(<FormoForm form={{ fields: { rating: { component: Stars, val: 4, editable: false } } }} />)
    expect(text()).toContain('★ 4 (4)')
    expect(text()).not.toContain('editable stars')
  })

  it('a custom component without readOnly falls back to the default read-only view', async () => {
    await render(<FormoForm form={{ fields: { rating: { component: Plain, val: 3, editable: false } } }} />)
    expect(text()).toContain('Rating3')
    expect(text()).not.toContain('plain control')
  })

  it('editable custom components render as usual', async () => {
    await render(<FormoForm form={{ fields: { rating: { component: Stars, val: 5 } } }} />)
    expect(text()).toContain('editable stars: 5')
  })

  it('editable can be a function of the values — the view switches live', async () => {
    const { Harness, latest } = makeHarness()
    await render(
      <Harness
        def={{
          fields: {
            locked: 'checkbox',
            color: { driver: 'select', opts: { r: 'Red' }, editable: ({ values }) => !values.locked },
          },
        }}
      />,
    )
    expect(byRole('combobox')).toHaveLength(1)
    await run(() => latest.form!.val('locked', true))
    expect(byRole('combobox')).toHaveLength(0)
    expect(text()).toContain('ColorRed')
  })

  it('read-only values are not validated; exclude: true values are not submitted', async () => {
    const { Harness, latest } = makeHarness()
    let submitted: Record<string, unknown> | undefined
    await render(
      <Harness
        def={{
          fields: {
            id: { editable: false, exclude: true, val: 7 },
            status: { editable: false, required: true },
            name: { val: 'Ann' },
          },
        }}
        options={{ onSubmit: (v) => (submitted = v) }}
      />,
    )
    await run(() => latest.form!.submit())
    expect(latest.form!.outcome?.result).toBe('success')
    expect(submitted).toEqual({ status: '', name: 'Ann' })
    expect(byRole('alert')).toHaveLength(0)
  })
})
