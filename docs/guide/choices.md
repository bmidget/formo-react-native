# Choices & Read-only Fields

The `select`, `radios`, `checkboxes` and `checkbox` drivers use the same definitions as formo-vue.

```ts
Formo.form('order')
  .add('size', 'select', { opts: { s: 'Small', m: 'Medium', l: 'Large' } })
  .add('crust', 'select', { blank: true, opts: { Classic: { thin: 'Thin' }, Special: { stuffed: 'Stuffed' } } })
  .add('extras', 'select', { attr: { multiple: true }, opts: ['garlic', 'chili oil'] })
  .add('delivery', 'radios', { opts: [{ value: 'pickup', label: 'Pick up' }, { value: 'drone', label: 'Drone', disabled: true }] })
  .add('toppings', 'checkboxes', { rules: 'min_items:2', opts: { ham: 'Ham', basil: 'Basil' } })
  .add('terms', 'checkbox', { label: 'I accept the terms', required: true })
```

<Demo name="ChoicesExample" />

## Options (`opts`, or `options`)

| Shape | Example |
| --- | --- |
| value ⇒ label | `{ run: 'Running', swim: 'Swimming' }` |
| bare values (the value is the label) | `['a', 'b']`, `[1, 2]` |
| objects | `[{ value: 1, label: 'One', disabled: true }]` |
| tuples | `[[1, 'One']]` |
| option groups | `{ Exercise: { run: 'Running' } }`, `[{ label: 'Exercise', options: [...] }]` |

Option values keep their JavaScript type. Matching is loose, so `1` matches `'1'`.

## Selects

| | Closed select shows | Value |
| --- | --- | --- |
| no `blank` | the first enabled option, like a browser `<select>` | that option's value |
| `blank: true` | **Select item** | `null` until an option is picked |
| `blank: 'Pick one'` | **Pick one** | `null` until an option is picked |
| `attr: { multiple: true }` | the selected labels, or **Select items** (or the `blank` text) | an array, in the options' order |

A single select without a blank option always holds one of its options, just as a browser `<select>` does. If its value doesn't match any option (initially, after `load()` or `val()`), it settles on the first enabled option.

## Values

| Driver | Empty value | Control |
| --- | --- | --- |
| `select` | `null` (multiple: `[]`) | a button opening the options in a modal |
| `radios` | `null` | a radio group (`inline: true` lays it out in a row) |
| `checkboxes` | `[]` | a checkbox list (`inline: true` lays it out in a row) |
| `checkbox` / `bool` | `false` | a box with its label next to it |
| `switch` | `false` | a native `Switch` |

`min_items:n` and `max_items:n` count the selected items. `required` fails on `null`, `[]` and unchecked boxes.

## Read-only fields

`editable: false` shows the value as text. Option labels are used for choices, **Yes / No** for booleans, and **—** when the value is empty. `editable` can also be a function of the values, e.g. `({ values }) => !values.locked`. Read-only fields aren't validated. Add `exclude: true` to also leave a field out of what's submitted (forms built with `formFromModel(..., { mode: 'update' })` do this for `readOnly` fields).

### Read-only views in custom components

A custom `component` can implement its own read-only view as a static `readOnly` component. Components that don't get the default view (`FormoUneditable`).

```tsx
import type { FormoControlProps, FormoReadOnlyProps } from 'formo-react-native'

function StarRating({ field }: FormoControlProps) {
  /* the editable control */
}
StarRating.readOnly = ({ field, text }: FormoReadOnlyProps) => <Stars value={Number(field.value)} />

Formo.form().add('rating', { component: StarRating, editable: false })
```

`text` is the value formatted the way the default view formats it.

# Error Display & Checklists

Set `errorDisplay: 'first' | 'all' | 'checklist'` per field, or for a whole form or group:

```tsx
// on a field (or the `checklist: true` shortcut)
.add('handle', { errorDisplay: 'all', rules: 'min:4|alpha_dash' })

// on a form or group definition — applies to every field below it
Formo.form({ config: { errorDisplay: 'checklist' } })

// for a whole form
useFormo(def, { config: { errorDisplay: 'all' } })
<FormoForm form={def} config={{ errorDisplay: 'all' }} />
```

The nearest setting wins, and the default is `first`.

| `errorDisplay` | Shows |
| --- | --- |
| `first` | the first failing rule's message |
| `all` | every failing message (`field.errors`, `form.allErrors`) |
| `checklist` | every rule as a live requirement (✗ / ✓) that updates as the user types. Unmet requirements turn red after a failed submit. Errors the list already shows aren't repeated (`required` still is) |

Requirement texts come from the rule's `label` (`{ rule: 'regex', params: [/x/], label: 'Has an x' }`), the field's `requirements` (`{ min: 'Eight characters or more' }`), or the built-in texts.

<Demo name="ChecklistExample" />
