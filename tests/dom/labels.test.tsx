import React from 'react'
import { describe, expect, it } from 'vitest'
import { Formo, FormoForm, normalize } from '../../src'
import type { FieldDef } from '../../src'
import { byRole, oneByRole, render, text } from './helpers'

describe('label: false / null (formo-vue: hide the label)', () => {
  it('is accepted by the types, in definitions and the builder, and resolves to an empty label', () => {
    const def: FieldDef = { fields: { a: { label: false }, b: { label: null }, c: {} } }
    const built = Formo.form().add('a', { label: false }).add('b', 'text', { label: null })
    expect(normalize(def).fields.map((f) => f.label)).toEqual(['', '', 'C'])
    expect(normalize(built).fields.map((f) => f.label)).toEqual(['', ''])
  })

  it('hides the label, but controls keep an accessible name and buttons a text', async () => {
    await render(
      <FormoForm
        form={{
          fields: {
            query: { label: false, placeholder: 'Search…' },
            terms: { driver: 'checkbox', label: false, required: true },
            color: { driver: 'select', label: null, blank: true, opts: ['red'] },
            go: { driver: 'button', label: false },
            address: { label: false, fields: { street: {} } },
          },
        }}
      />,
    )
    const t = text()
    expect(t).not.toContain('Query')
    expect(t).not.toContain('Terms')
    expect(t).not.toContain('Address')
    expect(t).toContain('Street')
    // no lone required marker next to a hidden checkbox label
    expect(oneByRole('checkbox').textContent).toBe('')
    expect(oneByRole('checkbox').getAttribute('aria-label')).toBe('Terms')
    expect(document.querySelector('input')!.getAttribute('aria-label')).toBe('Query')
    expect(oneByRole('combobox').getAttribute('aria-label')).toBe('Color')
    expect(oneByRole('button', 'Go')).toBeTruthy()
    // a hidden group title: the group has no name
    expect(byRole('group').some((g) => g.getAttribute('aria-label') === 'Address')).toBe(false)
  })
})
