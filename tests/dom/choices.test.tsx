import React from 'react'
import { describe, expect, it } from 'vitest'
import { byRole, oneByRole, press, render, run, text } from './helpers'
import { makeHarness } from './harness'

describe('FormoRadios', () => {
  it('a radiogroup; picking sets the value (null before)', async () => {
    const { Harness, latest } = makeHarness()
    await render(<Harness def={{ fields: { plan: { driver: 'radios', opts: { free: 'Free', pro: 'Pro' }, required: true } } }} />)
    const group = oneByRole('radiogroup')
    expect(group.getAttribute('aria-label')).toBe('Plan')
    expect(latest.form!.values.plan).toBeNull()

    await press(oneByRole('radio', 'Pro'))
    expect(latest.form!.values.plan).toBe('pro')
    expect(oneByRole('radio', 'Pro').getAttribute('aria-checked')).toBe('true')
    expect(oneByRole('radio', 'Free').getAttribute('aria-checked')).toBe('false')
    expect(latest.form!.touched.plan).toBe(true)
  })

  it('disabled options and disabled fields cannot be picked', async () => {
    const { Harness, latest } = makeHarness()
    await render(
      <Harness
        def={{
          fields: {
            a: { driver: 'radios', opts: [{ value: 'x', label: 'X', disabled: true }, 'y'] },
            b: { driver: 'radios', opts: ['z'], disabled: true },
          },
        }}
      />,
    )
    await press(oneByRole('radio', 'X'))
    await press(oneByRole('radio', 'z'))
    expect(latest.form!.values).toEqual({ a: null, b: null })
  })
})

describe('FormoCheckboxes', () => {
  it('an array of values in the options order', async () => {
    const { Harness, latest } = makeHarness()
    await render(<Harness def={{ fields: { toppings: { driver: 'checkboxes', opts: { ham: 'Ham', olives: 'Olives', basil: 'Basil' } } } }} />)
    expect(oneByRole('group').getAttribute('aria-label')).toBe('Toppings')
    await press(oneByRole('checkbox', 'Basil'))
    await press(oneByRole('checkbox', 'Ham'))
    expect(latest.form!.values.toppings).toEqual(['ham', 'basil'])
    await press(oneByRole('checkbox', 'Basil'))
    expect(latest.form!.values.toppings).toEqual(['ham'])
  })

  it('min_items errors after a submit', async () => {
    const { Harness, latest } = makeHarness()
    await render(<Harness def={{ fields: { toppings: { driver: 'checkboxes', opts: ['a', 'b', 'c'], rules: 'min_items:2' } } }} />)
    await press(oneByRole('checkbox', 'a'))
    await run(() => latest.form!.submit())
    expect(latest.form!.errors).toEqual({ toppings: 'Choose at least 2 Toppings' })
    expect(oneByRole('alert').textContent).toBe('Choose at least 2 Toppings')
  })
})

describe('FormoCheckbox (single) vs FormoSwitch', () => {
  it('checkbox: a box with its label beside it (no label above), toggling a boolean', async () => {
    const { Harness, latest } = makeHarness()
    await render(<Harness def={{ fields: { terms: { driver: 'checkbox', label: 'I accept the terms', required: true } } }} />)
    const box = oneByRole('checkbox')
    expect(box.textContent).toBe('I accept the terms *')
    // the label is rendered once — inside the control
    expect(text().split('I accept the terms').length - 1).toBe(1)
    expect(byRole('switch')).toHaveLength(0)

    await run(() => latest.form!.submit())
    expect(latest.form!.errors.terms).toBe('I accept the terms is required')

    await press(box)
    expect(latest.form!.values.terms).toBe(true)
    expect(box.getAttribute('aria-checked')).toBe('true')
    await press(box)
    expect(latest.form!.values.terms).toBe(false)
  })

  it('bool is a checkbox; switch stays a switch', async () => {
    const { Harness, latest } = makeHarness()
    await render(<Harness def={{ fields: { ok: 'bool', news: { driver: 'switch', val: true } } }} />)
    expect(byRole('checkbox')).toHaveLength(1)
    expect(byRole('switch')).toHaveLength(1)
    expect(latest.form!.values).toEqual({ ok: false, news: true })
  })
})
