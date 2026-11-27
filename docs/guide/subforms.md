# Subforms & Blueprints

Subforms and blueprints use the same definitions as formo-vue.

## Subforms

Add a form to a form (or add a `Formo.group()`) and you get a subform. Its fields' values nest under its alias, and subforms can nest inside each other.

```ts
const address = () => Formo.form().add('street').add('city').add('zip')

Formo.form('user')
  .add('name', { required: true })
  .add('address', address())                                    // values.address.street
  .add(Formo.group('contact', { config: { namespaces: false } }) // visual only: values.email
    .add('email', 'input|email'))
  .add(Formo.group('shipping', { rules: [(v) => !!v.recipient || 'Who is it for?'] })
    .add('recipient')
    .add('address', address()))                                 // values.shipping.address.city
```

The same thing as a plain object: `{ fields: { address: { fields: { street: {}, zip: {} } } } }`.

- `config: { namespaces: false }` makes a group visual only: its fields' values stay at the parent's level. The setting cascades to groups inside it.
- `rules` on a group run against its values object after its fields pass. The error shows on the group, under `form.errors.shipping`.
- `label`, `message` and `render: false` work on groups too.

<Demo name="SubformsExample" />

## Blueprints (repeatable rows)

Use `blueprint: true` (or the builder's `padBlueprint()`) to make a group a template for rows. Its value is an array of row objects, and paths look like `phones[0].number`.

```ts
Formo.group('phones', {
  min: 1,                    // rows it starts with (without `val`); the remove buttons stop here
  max: 4,                    // the add button stops here
  addLabel: 'Add phone',     // default "Add another"
  removeLabel: 'Delete',     // default "Remove"
  rowLabel: 'Phone :index',  // default ":label #:index"
  rules: [(rows) => rows.filter((r) => r.type === 'mobile').length <= 1 || 'Only one mobile number, please'],
})
  .addGroup('type', 'select', { mobile: 'Mobile', home: 'Home' }, 'mobile')
  .add('number', 'input|tel', { required: true })
  .padBlueprint([{ number: '555 010 9999' }])   // pre-filled rows — padBlueprint(2): two empty ones, padBlueprint(0): none
```

- New rows get the row's defaults, merged with the values you pass: `form.fields.phones.add({ number: '…' })`.
- Rows loaded with `initialValues`, `load()` or `val()` are completed with the row defaults.
- Blueprints nest recursively: rows inside rows, subforms inside rows.
- Each row has a stable `key`. When a row is removed, the later rows keep their inputs, and their errors and touched state move with them.

<Demo name="BlueprintsExample" />

## Handles

Handles are nested like the form, as in formo-vue:

```ts
form.fields.address.fields.zip                // a subform's fields
form.fields.phones.rows[0].fields.number      // a row's fields
form.fields.phones.add({ type: 'home' })      // add a row (unless `max` is reached)
form.fields.phones.remove(0)                  // remove one (unless `min` is reached)
form.fields.phones.canAdd / .canRemove
form.field('address.zip') / form.field('zip') // by path, or by alias (the shallowest match)
```

Every handle has a `kind` (`field`, `group` or `blueprint`), a `path`, a `value` and an `error`.

## Your own markup

```tsx
// The whole blueprint, your way (formo-vue's default slot)
<FormoField field={form.fields.education}>
  {({ rows, add, canAdd }) => (
    <View>
      {rows.map((row) => (
        <View key={row.key}>
          <FormoInput field={row.fields.school} />
          <Pressable onPress={row.remove}><Text>×</Text></Pressable>
        </View>
      ))}
      {canAdd ? <Pressable onPress={() => add()}><Text>+ Add school</Text></Pressable> : null}
    </View>
  )}
</FormoField>

// Your layout inside the default frames (formo-vue's #fields / #row slots)
<FormoGroup group={form.fields.address} renderFields={(group) => <FormoInput field={group.fields.zip} />} />
<FormoBlueprint blueprint={form.fields.phones} renderRow={(row) => <FormoInput field={row.fields.number} />} />
```

## Server errors

`form.setErrors()` accepts what servers send:
- Laravel / Inertia keys such as `phones.0.number` become `phones[0].number`.
- Nested objects work: `{ address: { zip: '…' } }`.
- `':self'` sets a group's own error, and at the top level the form's own error: `{ address: { ':self': '…' } }`, `{ ':self': '…' }`.

## From models

`formFromModel()` and `Formo.fromModel()` turn objects into subforms and arrays of objects into blueprints, for example Laravel's `phones.*.number`. Each row's `id` is kept as a hidden field, so existing rows keep their identity when submitted. `values` fill the rows.
