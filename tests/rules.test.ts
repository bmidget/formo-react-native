import { describe, expect, it } from 'vitest'
import { normalize } from '../src/core/normalize'
import { evaluateChecklist, parseRule, validateField, validateFieldAll } from '../src/core/rules'
import type { FieldDef } from '../src/types'

const field = (def: FieldDef) => normalize({ fields: [{ alias: 'f', ...def }] }).fields[0]
const lines = (items: Array<{ passed: boolean; label: string }>) => items.map((i) => `${i.passed ? '✓' : '✗'} ${i.label}`)

describe('rule notations (formo-vue)', () => {
  it('strings, tuples, { rule } objects, object notation, functions', () => {
    expect(parseRule('required|min:3')).toEqual([
      { name: 'required', params: [] },
      { name: 'min', params: ['3'] },
    ])
    // only the first `:` separates name and params
    expect(parseRule('regex:^a:b$')).toEqual([{ name: 'regex', params: ['^a:b$'] }])
    expect(parseRule(['between', [1, 10]])).toEqual([{ name: 'between', params: [1, 10] }])
    expect(parseRule({ rule: 'regex', params: [/x/], label: 'Has an x', message: 'Need x' })).toEqual([
      { name: 'regex', params: [/x/], label: 'Has an x', message: 'Need x' },
    ])
    expect(parseRule({ required: true, min: 3, max: false })).toEqual([
      { name: 'required', params: [] },
      { name: 'min', params: [3] },
    ])
    function even(v: unknown) {
      return Number(v) % 2 === 0
    }
    expect(parseRule(even)[0]).toMatchObject({ name: 'even', params: [] })
  })

  it('per-rule messages and errorMessages win over built-ins', async () => {
    expect(await validateField(field({ rules: [{ rule: 'min', params: [3], message: 'Too short!' }] }), 'ab', {}, 'f')).toBe('Too short!')
    expect(await validateField(field({ required: true, errorMessages: { required: 'Tell us!' } }), '', {}, 'f')).toBe('Tell us!')
  })

  it('a labelled custom rule falls back to its label instead of ":field is invalid"', async () => {
    const node = field({ rules: [{ rule: (v: unknown) => !/(\d)\1/.test(String(v)), label: 'No digit twice in a row' }] })
    expect(await validateField(node, '1123', {}, 'f')).toBe('No digit twice in a row')
  })
})

describe('rules for choices', () => {
  it('required fails on empty lists and unchecked boxes', async () => {
    expect(await validateField(field({ driver: 'checkboxes', required: true }), [], {}, 'f')).toBe('F is required')
    expect(await validateField(field({ driver: 'checkbox', required: true }), false, {}, 'f')).toBe('F is required')
    expect(await validateField(field({ driver: 'checkbox', required: true }), true, {}, 'f')).toBeUndefined()
    expect(await validateField(field({ driver: 'radios', required: true }), null, {}, 'f')).toBe('F is required')
  })

  it('min_items / max_items count items; min on a list checks each item (VeeValidate)', async () => {
    const node = field({ label: 'toppings', driver: 'checkboxes', rules: 'min_items:2|max_items:3' })
    expect(await validateField(node, ['a'], {}, 'f')).toBe('Choose at least 2 toppings')
    expect(await validateField(node, ['a', 'b'], {}, 'f')).toBeUndefined()
    expect(await validateField(node, ['a', 'b', 'c', 'd'], {}, 'f')).toBe('Choose at most 3 toppings')
    expect(await validateField(node, [], {}, 'f')).toBeUndefined() // empty passes, `required` is for that
    expect(await validateField(field({ rules: 'min:2' }), ['ab', 'c'], {}, 'f')).toBe('F must be at least 2 characters')
  })

  it('one_of / not_one_of', async () => {
    const node = field({ rules: [['one_of', ['a', 'b']]] })
    expect(await validateField(node, 'a', {}, 'f')).toBeUndefined()
    expect(await validateField(node, ['a', 'z'], {}, 'f')).toBe('F must be one of the available options')
    expect(await validateField(field({ rules: 'not_one_of:x' }), 'x', {}, 'f')).toBe('F is not an allowed value')
  })
})

describe('errorDisplay: all', () => {
  it('bails by default, collects every message when asked', async () => {
    const node = field({ label: 'A', val: 'x', rules: 'min:3|numeric' })
    expect(await validateFieldAll(node, 'x', {}, 'f')).toEqual(['A must be at least 3 characters'])
    expect(await validateFieldAll(node, 'x', {}, 'f', { bails: false })).toEqual(['A must be at least 3 characters', 'A must be a number'])
  })
})

describe('checklists', () => {
  const password = field({ label: 'Password', checklist: true, rules: 'required|min:8|mixed_case|numbers|symbols' })

  it('lists every requirement as unmet while empty (required is implied), then updates with the value', async () => {
    expect(password.errorDisplay).toBe('checklist')
    expect(lines(await evaluateChecklist(password, '', {}, 'f'))).toEqual([
      '✗ At least 8 characters',
      '✗ Uppercase and lowercase letters',
      '✗ At least one number',
      '✗ At least one symbol',
    ])
    expect(lines(await evaluateChecklist(password, 'abcdefgH', {}, 'f'))).toEqual([
      '✓ At least 8 characters',
      '✓ Uppercase and lowercase letters',
      '✗ At least one number',
      '✗ At least one symbol',
    ])
    expect((await evaluateChecklist(password, 'abcdefgH1!', {}, 'f')).every((i) => i.passed)).toBe(true)
  })

  it('each line carries the error message its rule would produce', async () => {
    const [min] = await evaluateChecklist(password, 'short', {}, 'f')
    expect(min).toEqual({ rule: 'min', label: 'At least 8 characters', passed: false, message: 'Password must be at least 8 characters' })
  })

  it('uses explicit labels, per-field requirements and cross-field refs', async () => {
    const root = normalize({
      fields: {
        password: { driver: 'input|password' },
        confirm: {
          driver: 'input|password',
          errorDisplay: 'checklist',
          requirements: { min: 'Eight or more characters' },
          rules: ['min:8', { rule: 'regex', params: [/^\S*$/], label: 'No spaces' }, 'confirmed:@password'],
        },
      },
    })
    const confirm = root.fields[1]
    const values = { password: 'Secret1!', confirm: '' }
    expect(lines(await evaluateChecklist(confirm, 'Secret1 ', values, 'confirm'))).toEqual([
      '✓ Eight or more characters',
      '✗ No spaces',
      '✗ Matches Password',
    ])
    expect(lines(await evaluateChecklist(confirm, 'Secret1!', values, 'confirm'))).toEqual([
      '✓ Eight or more characters',
      '✓ No spaces',
      '✓ Matches Password',
    ])
  })

  it('`required` is listed only when it has a label', async () => {
    const node = field({ checklist: true, rules: 'required|digits:4', requirements: { required: 'Needed' } })
    expect(lines(await evaluateChecklist(node, '', {}, 'f'))).toEqual(['✗ Needed', '✗ Exactly 4 digits'])
  })
})
