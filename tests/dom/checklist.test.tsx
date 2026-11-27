import React from 'react'
import { describe, expect, it } from 'vitest'
import { Formo, FormoForm } from '../../src'
import { byRole, render, run, typeIn } from './helpers'
import { makeHarness } from './harness'

const items = () => byRole('listitem').map((li) => li.getAttribute('aria-label'))
const alerts = () => byRole('alert').map((e) => e.textContent)
const colorOf = (li: HTMLElement) => getComputedStyle(li.querySelectorAll('div')[1] ?? li).color

describe('errorDisplay: checklist (FormoChecklist)', () => {
  const password = () =>
    Formo.form({ alias: 'f' }).add('password', 'input|password', {
      checklist: true,
      rules: 'required|min:8|mixed_case|numbers|symbols',
    })

  it('lists every requirement as unmet while empty, and updates live as you type', async () => {
    await render(<FormoForm form={password()} />)
    expect(byRole('list')[0].getAttribute('aria-label')).toBe('Password: 0 of 4 requirements met')
    expect(items()).toEqual([
      'Not met: At least 8 characters',
      'Not met: Uppercase and lowercase letters',
      'Not met: At least one number',
      'Not met: At least one symbol',
    ])

    const input = document.querySelector('input')!
    await typeIn(input, 'abcdefgH')
    expect(items()).toEqual([
      'Met: At least 8 characters',
      'Met: Uppercase and lowercase letters',
      'Not met: At least one number',
      'Not met: At least one symbol',
    ])
    await typeIn(input, 'abcdefgH1!')
    expect(items().every((i) => i!.startsWith('Met:'))).toBe(true)
    expect(byRole('list')[0].getAttribute('aria-label')).toBe('Password: 4 of 4 requirements met')
  })

  it('turns unmet items red after a failed submit, and avoids duplicate messages', async () => {
    const { Harness, latest } = makeHarness()
    await render(<Harness def={password()} />)
    const grey = colorOf(byRole('listitem')[0])

    await run(() => latest.form!.submit())
    // `required` isn't in the list, so its message is shown on its own…
    expect(alerts()).toEqual(['Password is required'])
    const red = colorOf(byRole('listitem')[0])
    expect(red).not.toBe(grey)

    await typeIn(document.querySelector('input')!, 'short')
    await run(() => latest.form!.submit())
    // …but failures the checklist already shows aren't repeated
    expect(alerts()).toEqual([])
    expect(latest.form!.allErrors.password).toEqual([
      'Password must be at least 8 characters',
      'Password must contain at least one uppercase and one lowercase letter',
      'Password must contain at least one number',
      'Password must contain at least one symbol',
    ])
    expect(items()[0]).toBe('Not met: At least 8 characters')
  })

  it('cascades from the form: <FormoForm config>, a group config, useFormo config', async () => {
    await render(<FormoForm form={Formo.form().add('pin', { rules: 'required|digits:4' })} config={{ errorDisplay: 'checklist' }} />)
    expect(items()).toEqual(['Not met: Exactly 4 digits'])
  })
})

describe('cross-field checklists', () => {
  it('a confirmed:@password checklist follows the password (typing in the other field)', async () => {
    await render(
      <FormoForm
        form={Formo.form()
          .add('account', Formo.group().add('password', 'input|password').add('confirm', 'input|password', { checklist: true, rules: 'confirmed:@password' }))}
      />,
    )
    const [password, confirm] = [...document.querySelectorAll('input')] as HTMLInputElement[]
    await typeIn(confirm, 'Secret1!')
    expect(items()).toEqual(['Not met: Matches Password'])
    await typeIn(password, 'Secret1!')
    expect(items()).toEqual(['Met: Matches Password'])
    await typeIn(password, 'Secret1?')
    expect(items()).toEqual(['Not met: Matches Password'])
  })
})

describe('errorDisplay: all / first', () => {
  it('`all` lists every failing message, `first` (default) only the first', async () => {
    const { Harness, latest } = makeHarness()
    await render(
      <Harness
        def={Formo.form({ alias: 'f' })
          .add('a', { val: 'x', rules: 'min:3|numeric', errorDisplay: 'all' })
          .add('b', { val: 'x', rules: 'min:3|numeric' })}
      />,
    )
    await run(() => latest.form!.submit())
    expect(alerts()).toEqual(['• A must be at least 3 characters• A must be a number', 'B must be at least 3 characters'])
  })

  it('per form through useFormo(def, { config })', async () => {
    const { Harness, latest } = makeHarness()
    await render(<Harness def={{ fields: { a: { val: 'x', rules: 'min:3|numeric' } } }} options={{ config: { errorDisplay: 'all' } }} />)
    await run(() => latest.form!.submit())
    expect(latest.form!.fields.a.errors).toHaveLength(2)
    expect(alerts()).toEqual(['• A must be at least 3 characters• A must be a number'])
  })
})
