import { describe, expect, it } from 'vitest'
import {
  collectLeaves,
  evaluateChecklists,
  isEditable,
  settleValues,
  submittableValues,
  validateLeaves,
  visibleError,
} from '../src/core/fields'
import { normalize } from '../src/core/normalize'
import type { FieldDef } from '../src/types'

const leaves = (def: FieldDef, config = {}) => collectLeaves(normalize(def), config)

describe('errorDisplay cascade: field > group config > form config > useFormo config > first', () => {
  it('resolves per field', () => {
    const list = leaves(
      {
        config: { errorDisplay: 'all' },
        fields: {
          a: 'text',
          b: { errorDisplay: 'first' },
          pw: { checklist: true },
          group: { config: { errorDisplay: 'checklist' }, fields: { c: 'text', d: { errorDisplay: 'all' } } },
        },
      },
      { errorDisplay: 'first' },
    )
    expect(Object.fromEntries(list.map((l) => [l.path, l.errorDisplay]))).toEqual({
      a: 'all',
      b: 'first',
      pw: 'checklist',
      'group.c': 'checklist',
      'group.d': 'all',
    })
    expect(leaves({ fields: { a: 'text' } })[0].errorDisplay).toBe('first')
    expect(leaves({ fields: { a: 'text' } }, { errorDisplay: 'checklist' })[0].errorDisplay).toBe('checklist')
  })
})

describe('read-only and excluded fields', () => {
  it('editable can be a function of the values', () => {
    const [name] = leaves({ fields: { name: { editable: ({ values }) => !values.locked } } })
    expect(isEditable(name, { locked: false })).toBe(true)
    expect(isEditable(name, { locked: true })).toBe(false)
  })

  it('read-only and excluded fields are not validated; excluded ones are not submitted', async () => {
    const list = leaves({
      fields: {
        id: { editable: false, exclude: true, required: true },
        status: { editable: false, required: true },
        email: { required: true },
      },
    })
    const values = { id: 7, status: '', email: '' }
    const { errors } = await validateLeaves(list, values)
    expect(errors).toEqual({ email: 'Email is required' })
    expect(submittableValues(list, values)).toEqual({ status: '', email: '' })
  })
})

describe('validateLeaves', () => {
  it('first fields bail, all / checklist fields collect every message', async () => {
    const list = leaves({
      fields: {
        a: { rules: 'min:3|numeric', errorDisplay: 'all' },
        b: { rules: 'min:3|numeric' },
      },
    })
    const { errors, allErrors } = await validateLeaves(list, { a: 'x', b: 'x' })
    expect(errors).toEqual({ a: 'A must be at least 3 characters', b: 'B must be at least 3 characters' })
    expect(allErrors).toEqual({
      a: ['A must be at least 3 characters', 'A must be a number'],
      b: ['B must be at least 3 characters'],
    })
  })

  it('resolves @refs inside groups and labels :other', async () => {
    const list = leaves({
      fields: { account: { fields: { password: { label: 'Secret' }, confirm: { rules: 'confirmed:@password' } } } },
    })
    const { errors } = await validateLeaves(list, { account: { password: 'a', confirm: 'b' } })
    expect(errors).toEqual({ 'account.confirm': 'Confirm must be the same as Secret' })
  })
})

describe('checklists + visible errors', () => {
  it('only shows the messages the checklist does not already show', async () => {
    const list = leaves({ fields: { pw: { label: 'Password', checklist: true, rules: 'required|min:8' } } })
    const checklist = (await evaluateChecklists(list, { pw: '' })).pw
    const empty = await validateLeaves(list, { pw: '' })
    expect(visibleError({ error: empty.errors.pw, errors: empty.allErrors.pw, errorDisplay: 'checklist', checklist })).toBe(
      'Password is required',
    )
    const short = await validateLeaves(list, { pw: 'abc' })
    const shortList = (await evaluateChecklists(list, { pw: 'abc' })).pw
    expect(visibleError({ error: short.errors.pw, errors: short.allErrors.pw, errorDisplay: 'checklist', checklist: shortList })).toBeUndefined()
  })
})

describe('settleValues', () => {
  it('snaps single selects without blank to an option, like a browser <select>', () => {
    const list = leaves({
      fields: {
        a: { driver: 'select', opts: ['x', 'y'] },
        b: { driver: 'select', opts: ['x'], blank: true },
        c: { driver: 'select', opts: ['x'], attr: { multiple: true } },
      },
    })
    expect(settleValues(list, { a: 'nope', b: 'nope', c: ['nope'] })).toEqual({ a: 'x', b: 'nope', c: ['nope'] })
  })
})
