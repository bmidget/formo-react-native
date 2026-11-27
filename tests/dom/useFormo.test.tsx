import React from 'react'
import { describe, expect, it } from 'vitest'
import { oneByRole, press, render, run } from './helpers'
import { makeHarness } from './harness'

describe('useFormo', () => {
  it('val(path) reads and val(path, value) writes — with or without options (regression)', async () => {
    for (const options of [undefined, { onSubmit: () => true }]) {
      const { Harness, latest } = makeHarness()
      await render(<Harness def={{ fields: { x: { val: 'init' }, plan: { driver: 'radios', opts: ['a', 'b'] } } }} options={options} />)
      expect(latest.form!.val('x')).toBe('init')
      await run(() => latest.form!.val('x'))
      expect(latest.form!.values.x).toBe('init')
      await run(() => latest.form!.val('x', 'new'))
      expect(latest.form!.values.x).toBe('new')
      // setValue from a control goes through val()
      await press(oneByRole('radio', 'b'))
      expect(latest.form!.values.plan).toBe('b')
      document.body.innerHTML = ''
    }
  })

  it('load / reset settle selects like a browser; setErrors keeps every message', async () => {
    const { Harness, latest } = makeHarness()
    await render(<Harness def={{ fields: { size: { driver: 'select', opts: ['s', 'm'] } } }} />)
    await run(() => latest.form!.load({ size: 'xl' }))
    expect(latest.form!.values.size).toBe('s')
    await run(() => latest.form!.load({ size: 'm' }))
    expect(latest.form!.values.size).toBe('m')
    expect(latest.form!.dirty).toBe(true)
    await run(() => latest.form!.reset())
    expect(latest.form!.values.size).toBe('s')
    expect(latest.form!.dirty).toBe(false)

    await run(() => latest.form!.setErrors({ size: ['Too big', 'Sold out'] }))
    expect(latest.form!.errors).toEqual({ size: 'Too big' })
    expect(latest.form!.allErrors).toEqual({ size: ['Too big', 'Sold out'] })
  })

  it('the invalid outcome carries the errors of this submit', async () => {
    const { Harness, latest } = makeHarness()
    let invalid: Record<string, string> | undefined
    await render(<Harness def={{ fields: { name: { required: true } } }} options={{ onInvalid: (errors) => (invalid = errors) }} />)
    await run(() => latest.form!.submit())
    expect(invalid).toEqual({ name: 'Name is required' })
    expect(latest.form!.outcome).toEqual({ result: 'invalid', errors: { name: 'Name is required' } })
  })
})
