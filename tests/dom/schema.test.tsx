import React from 'react'
import { describe, expect, it } from 'vitest'
import { Formo, fromJsonSchema, fromLaravel } from '../../src'
import { byRole, oneByRole, render, run, text } from './helpers'
import { makeHarness } from './harness'

describe('forms generated from models use the new controls', () => {
  it('Laravel in: → a select with a blank option, tags.* in: → checkboxes', async () => {
    const { Harness, latest } = makeHarness()
    const def = Formo.fromModel(fromLaravel({ rules: { role: 'required|in:admin,editor', tags: 'array', 'tags.*': 'in:a,b' } }))
    await render(<Harness def={def} />)
    expect(oneByRole('combobox').textContent).toContain('Select item')
    expect(byRole('checkbox').map((e) => e.textContent)).toEqual(['A', 'B'])
    expect(latest.form!.values).toEqual({ role: null, tags: [] })
  })

  it('update forms: readOnly fields are shown read-only, not validated, not submitted', async () => {
    const { Harness, latest } = makeHarness()
    let submitted: unknown
    const model = fromJsonSchema({
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['draft', 'live'], readOnly: true },
        title: { type: 'string' },
      },
    })
    const def = Formo.fromModel(model, { mode: 'update', values: { status: 'live', title: 'Hi' } })
    await render(<Harness def={def} options={{ initialValues: { status: 'live', title: 'Hi' }, onSubmit: (v) => (submitted = v) }} />)
    expect(text()).toContain('StatusLive')
    expect(byRole('combobox')).toHaveLength(0)
    await run(() => latest.form!.submit())
    expect(submitted).toEqual({ title: 'Hi' })
  })
})
