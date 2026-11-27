import { describe, expect, it } from 'vitest'
import { Formo } from '../src/core/builder'
import { FormoStore } from '../src/core/store'
import { displayValue } from '../src/core/options'
import { normalize } from '../src/core/normalize'
import type { FieldDef, FormoValueContext } from '../src/types'

/**
 * Definitions written in formo-vue syntax — taken from formo-vue's own tests and
 * playground examples — and what they must produce here. This is the contract
 * that keeps the two libraries interchangeable: a formo-vue change to this
 * syntax (or one here) should change this file on purpose.
 *
 * `it.todo` entries are formo-vue features this port doesn't have yet.
 */

const aliases = (fields: Array<{ alias?: unknown }> | undefined) => (fields ?? []).map((f) => f.alias)
const valuesOf = (definition: FieldDef | Formo) => new FormoStore(definition).values

describe('the builder (formo-vue tests/builder.test.ts)', () => {
  it('every add() signature', () => {
    const form = Formo.form({ alias: 'user' })
      .add('username')
      .add('notes', 'textarea', 'My notes')
      .add('email', 'input|email', { required: true })
      .add('hobbies', 'checkboxes', ['run'], { opts: { run: 'Running' } })
      .add('bio', { driver: 'textarea' })
      .add({ alias: 'age', driver: 'input|number' })
    const schema = form.toSchema()
    expect(schema.alias).toBe('user')
    expect((schema.fields as FieldDef[]).map((f) => [f.alias, f.driver, f.val])).toEqual([
      ['username', undefined, undefined],
      ['notes', 'textarea', 'My notes'],
      ['email', 'input|email', undefined],
      ['hobbies', 'checkboxes', ['run']],
      ['bio', 'textarea', undefined],
      ['age', 'input|number', undefined],
    ])
    expect('val' in ((schema.fields as FieldDef[])[0] as object)).toBe(false)
    expect(normalize(form).fields.find((f) => f.alias === 'email')!.required).toBe(true)
  })

  it('replaces spaces in aliases', () => {
    expect(Formo.form().add('first name').find('first_name')).toBeDefined()
  })

  it('adds subforms and converts added forms to groups', () => {
    const address = Formo.form().add('street').add('zip')
    const form = Formo.form().add('address', address)
    expect(normalize(form).fields[0]).toMatchObject({ alias: 'address', driver: 'group' })
    expect(form.find('zip')).toBeDefined()
  })

  it('pads blueprints', () => {
    expect(Formo.group('phones').add('number').padBlueprint(2).toSchema()).toMatchObject({ blueprint: true, val: [{}, {}] })
    expect(Formo.group('phones').add('number').padBlueprint([{ number: '555-1234' }]).toSchema()).toMatchObject({
      blueprint: true,
      val: [{ number: '555-1234' }],
    })
  })

  it.todo('orders fields (`order: [\'before\', …]`, `.order()`)')
  it.todo('creates subforms from existing fields (`.subform()`), `.flatten()`')
  it.todo('adds and removes rules (`addRulesFields`, `removeRule`), `attr` / `addClass` / dot-syntax `set`')
  it.todo('reads JSON definitions (`Formo.fromJSON`), expands dot keys, distributes form-level callbacks')
  it.todo('is reactive: changes after mount re-render (live builder)')
})

describe('nested object definitions (formo-vue tests/definitions.test.ts)', () => {
  it('keys are aliases; strings are drivers; falsy entries are skipped; subforms are entries with `fields`', () => {
    const isAdmin = false
    const root = normalize({
      alias: 'user',
      fields: {
        email: { driver: 'email', required: true },
        bio: 'textarea',
        admin: isAdmin && { driver: 'checkbox' },
        nothing: null,
        address: { label: 'Address', fields: { street: { required: true }, zip: 'input' } },
        phones: { blueprint: true, min: 1, fields: { number: 'tel' } },
      },
    })
    expect(aliases(root.fields)).toEqual(['email', 'bio', 'address', 'phones'])
    expect(root.fields[0]).toMatchObject({ driver: 'input', type: 'email', required: true })
    expect(root.fields[1].driver).toBe('textarea')
    expect(root.fields[2]).toMatchObject({ driver: 'group', label: 'Address' })
    expect(aliases(root.fields[2].fields)).toEqual(['street', 'zip'])
    expect(root.fields[3]).toMatchObject({ driver: 'group', blueprint: true, min: 1 })
    expect(root.fields[3].fields[0]).toMatchObject({ alias: 'number', type: 'tel' })
    expect(valuesOf({ fields: { phones: { blueprint: true, min: 1, fields: { number: 'tel' } } } } as FieldDef)).toEqual({ phones: [{ number: '' }] })
  })

  it('builders as entries get the key as alias; added forms become groups', () => {
    const address = Formo.form().add('street')
    const root = normalize(Formo.form({ alias: 'user', fields: { address } }))
    expect(root.fields[0]).toMatchObject({ alias: 'address', driver: 'group' })
    expect(aliases(root.fields[0].fields)).toEqual(['street'])
  })

  it('works with the builder (and .add() takes nested objects)', () => {
    const form = Formo.form({ alias: 'user', fields: { email: { driver: 'email' }, address: { fields: { street: {} } } } })
    form.add('billing', { label: 'Billing', fields: { street: {}, zip: { rules: 'digits:5' } } })
    form.find('address')!.add('city')
    expect(valuesOf(form)).toEqual({ email: '', address: { street: '', city: '' }, billing: { street: '', zip: '' } })
  })
})

describe('field types (formo-vue playground/examples/FieldTypes.vue)', () => {
  const hobbies = { run: 'Running', swim: 'Swimming', bike: 'Biking', hike: 'Hiking' }
  const activities = { Exercise: { run: 'Running', swim: 'Swimming' }, Dates: { movie: 'Movie', dinner: 'Dinner', bowling: 'Bowling' } }
  const form = () =>
    Formo.form({ alias: 'types' })
      .add(
        Formo.group('inputs', { label: 'Inputs' })
          .add('name', { attr: { placeholder: 'Text (default driver)' } })
          .add('email', 'input|email')
          .add('phone', 'input|tel', { message: '7, 10 or 11 digits' })
          .add('query', 'input|search')
          .add('secret_id', 'input|hidden', 'abc-123'),
      )
      .add(
        Formo.group('choices', { label: 'Options' })
          .addGroup('hobby', 'select', hobbies, 'swim', { label: 'Favorite hobby', blank: 'Choose…' })
          .addGroup('activity', 'select', activities, null, { blank: true })
          .addGroup('languages', 'select', ['PHP', 'TypeScript', 'Go', 'Rust'], ['TypeScript'], { attr: { multiple: true, size: 4 } })
          .addGroup('favorite_hobbies', 'checkboxes', hobbies, ['swim', 'hike'], { inline: true, rules: 'min_items:1' })
          .addGroup('plan', 'radios', [[1, 'Free'], [2, 'Pro — $9'], [3, 'Team — $29']], 1)
          .add('subscribe', 'bool', true, { label: 'Send me the newsletter' }),
      )
      .add(
        Formo.group('misc', { label: 'Other drivers' })
          .add('notes', 'textarea', { attr: { rows: 3 } })
          .addGroup('level', 'select', { 1: 'Beginner', 2: 'Expert' }, '2', { editable: false }),
      )
      .add(
        Formo.group('actions', { label: false, config: { namespaces: false } })
          .add('submit', 'button', { label: 'Submit', attr: { type: 'submit' } })
          .add('reset', 'button', { label: 'Reset', attr: { type: 'reset' } }),
      )

  it('produces formo-vue’s initial values', () => {
    expect(valuesOf(form())).toEqual({
      inputs: { name: '', email: '', phone: '', query: '', secret_id: 'abc-123' },
      choices: {
        hobby: 'swim',
        activity: null,
        languages: ['TypeScript'],
        favorite_hobbies: ['swim', 'hike'],
        plan: 1,
        subscribe: true,
      },
      misc: { notes: '', level: '2' },
    })
  })

  it('normalizes drivers, options and labels like formo-vue', () => {
    const root = normalize(form())
    const [inputs, choices, misc, actions] = root.fields
    expect(inputs.fields.map((f) => `${f.driver}|${f.type ?? ''}`)).toEqual(['input|', 'input|email', 'input|tel', 'input|search', 'input|hidden'])
    expect(choices.fields.find((f) => f.alias === 'subscribe')!.driver).toBe('checkbox') // bool
    expect(choices.fields.find((f) => f.alias === 'activity')!.options).toEqual([
      { label: 'Exercise', options: [{ value: 'run', label: 'Running' }, { value: 'swim', label: 'Swimming' }] },
      { label: 'Dates', options: [{ value: 'movie', label: 'Movie' }, { value: 'dinner', label: 'Dinner' }, { value: 'bowling', label: 'Bowling' }] },
    ])
    const level = misc.fields.find((f) => f.alias === 'level')!
    expect(level.editable).toBe(false)
    expect(displayValue(level, '2')).toBe('Expert')
    expect(actions.label).toBe('')
  })

  it.todo('drivers `datalist`, `set` (comma separated string), `file`, and input types `date` / `time` / `color` / `range` / `number` parsing')
})

describe('checklists (formo-vue playground/examples/Checklists.vue)', () => {
  it('`checklist: true`, per-field `errorDisplay`, `requirements`, labelled rule objects, group `config`', async () => {
    const store = new FormoStore(
      Formo.form({ alias: 'account' })
        .add('password', 'input|password', { checklist: true, rules: 'required|min:8|mixed_case|numbers|symbols' })
        .add('password_confirmation', 'input|password', { label: 'Confirm password', rules: 'required|confirmed:@password' })
        .add(
          Formo.group('compare', { label: 'Same rules, three displays', config: { namespaces: false } })
            .add('handle_first', { label: 'Handle', rules: 'required|min:4|alpha_dash|max:12' })
            .add('handle_all', { label: 'Handle', errorDisplay: 'all', rules: 'required|min:4|alpha_dash|max:12' })
            .add('handle_checklist', {
              label: 'Handle',
              errorDisplay: 'checklist',
              requirements: { min: '4 characters or more', max: '12 characters at most' },
              rules: ['required', 'min:4', { rule: 'regex', params: [/^[\w-]*$/], label: 'No spaces or symbols (- and _ are fine)' }, 'max:12'],
            }),
        ),
    )
    await new Promise((r) => setTimeout(r, 0))
    expect(Object.keys(store.values)).toEqual(['password', 'password_confirmation', 'handle_first', 'handle_all', 'handle_checklist'])
    expect(store.checklists.password.map((i) => i.label)).toEqual([
      'At least 8 characters',
      'Uppercase and lowercase letters',
      'At least one number',
      'At least one symbol',
    ])
    expect(store.checklists.handle_checklist.map((i) => i.label)).toEqual([
      '4 characters or more',
      'No spaces or symbols (- and _ are fine)',
      '12 characters at most',
    ])
    store.setValue('handle_all', 'a b')
    store.setValue('handle_first', 'a b')
    await store.validate()
    expect(store.allErrors.handle_all).toEqual(['Handle must be at least 4 characters', 'Handle must contain only numbers, letters and dashes'])
    expect(store.allErrors.handle_first).toEqual(['Handle must be at least 4 characters'])
  })
})

describe('subforms and blueprints (formo-vue playground/examples/Subforms.vue, Blueprints.vue)', () => {
  it('subforms: a form added as a subform, a namespaces: false group, errorMessages', async () => {
    const address = Formo.form()
      .add('street')
      .add('city')
      .add('zip', { rules: [['regex', [/^\d{5}$/]]], errorMessages: { regex: 'Zip must be 5 digits' } })
    const store = new FormoStore(
      Formo.form({ alias: 'user' })
        .add('first_name', { required: true })
        .add('last_name', { required: true })
        .add('address', address.set('classes', { groupBody: 'grid' }))
        .add(Formo.group('contact', { label: 'Contact (not namespaced)', config: { namespaces: false } }).add('email', 'input|email').add('phone', 'input|tel'))
        .add('save', 'button', { label: 'Save', attr: { type: 'submit' } }),
    )
    expect(store.values).toEqual({ first_name: '', last_name: '', address: { street: '', city: '', zip: '' }, email: '', phone: '' })
    store.setValue('address.zip', '123')
    await store.validate()
    expect(store.errors['address.zip']).toBe('Zip must be 5 digits')
  })

  it('blueprints: min / max / addLabel / rowLabel / a group rule over the rows / padBlueprint(rows) / padBlueprint(0)', async () => {
    const phoneTypes = { mobile: 'Mobile', home: 'Home', work: 'Work' }
    const store = new FormoStore(
      Formo.form({ alias: 'profile' })
        .add('name', { required: true })
        .add(
          Formo.group('phones', {
            min: 1,
            max: 4,
            addLabel: 'Add phone',
            rowLabel: 'Phone :index',
            rules: [(rows: Array<{ type: string }>) => rows.filter((r) => r.type === 'mobile').length <= 1 || 'Only one mobile number, please'],
          })
            .addGroup('type', 'select', phoneTypes, 'mobile', { label: 'Type' })
            .add('number', 'input|tel', { required: true, attr: { placeholder: '555 123 4567' } })
            .padBlueprint([{ type: 'mobile', number: '555 010 9999' }]),
        )
        .add(
          Formo.group('education', { addLabel: 'Add school', removeLabel: 'Delete', rowLabel: 'School :index', message: 'Optional — starts empty' })
            .add('school', { required: true })
            .add('graduated', 'input|number', { attr: { min: 1950, max: 2030 } })
            .padBlueprint(0),
        ),
    )
    expect(store.values).toEqual({ name: '', phones: [{ type: 'mobile', number: '555 010 9999' }], education: [] })
    const form = store.controller
    expect(form.fields.phones.rows!.map((r) => r.label)).toEqual(['Phone 1'])
    expect(form.fields.phones.canRemove).toBe(false)
    form.fields.phones.add!({ number: '2' })
    form.setErrors({})
    store.setValue('name', 'Ann')
    await store.validate()
    expect(store.errors).toEqual({ phones: 'Only one mobile number, please' })
  })

  it('editable as a function of the values (formo-vue FormoValueContext)', () => {
    const store = new FormoStore(Formo.form().add('locked', 'checkbox').add('name', { editable: ({ values }: FormoValueContext) => !values.locked }))
    expect(store.controller.fields.name.editable).toBe(true)
    store.setValue('locked', true)
    expect(store.controller.fields.name.editable).toBe(false)
  })

  it.todo('`ignore` / `exclude` conditions (`{ when, is, filled }`), `ignores` / `excludes`, `render` as a function')
  it.todo('callbacks (`pass` / `fail`), filters, `request()` / CSRF, i18n locales')
})
