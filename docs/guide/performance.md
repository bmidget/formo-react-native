# Performance & Reactivity

React Native has a 16.7 ms JS frame budget. If one keystroke re-renders a whole form, or the screen around it, that budget is gone: typing lags, press feedback comes late, and JS-driven animations stutter. In formo-react-native, each field's rendering is isolated: **a keystroke re-renders the field you type in, and nothing else.**

<Demo name="PerformanceExample" />

| Typing into 1 of 500 fields | Before | Now |
| --- | --- | --- |
| Other fields re-rendered | 499 | 0 |
| Screen (`useFormo`'s component) re-renders | 2 | 0 |
| React render time per keystroke (jsdom, desktop) | ~159 ms | ~1.5 ms, whatever the form's size |

## How it works

- **A store outside React.** `useFormo()` creates the form's store once and returns a stable controller. The component calling it doesn't re-render when the form changes.
- **Path-scoped writes.** Setting a field copies only the objects along its path (`address.zip`, `phones[1].number`), and `dirty` is tracked per field. Only structural changes (adding or removing rows, `load()`, `reset()`, a new definition) rebuild the form's shape.
- **Per-path subscriptions.** Every field component subscribes to its own path (`useSyncExternalStore`) and gets a cached snapshot: the same object until something it shows changes (value, error, touched state, `editable`, checklist). A write notifies that path and the groups above it, plus fields whose `editable` is a function of the values.
- **Memoized everything.** Fields, lists, subform frames and blueprint rows are `React.memo` components fed stable handles. Subform frames and blueprints don't re-render while you type inside them; adding a row renders only that row. Removing one re-renders only the rows after it, because their paths shift.
- **Narrow subscriptions.** The submit button listens to `submitting` only. Checklists are re-evaluated for the changed field only, plus checklists that read other fields (`confirmed:@password`, function rules).

## Reading form state in your components

`form.values`, `form.errors`, `form.dirty`… always return the **current** state. That's right for handlers and effects, but reading them during render doesn't re-render your component when they change. To display form state, subscribe to what you show:

```tsx
import { useFormoState, useFormoValue } from 'formo-react-native'

function SaveBar({ form }) {
  const dirty = useFormoState(form, (s) => s.dirty)             // re-renders when dirty flips
  const submitting = useFormoState(form, (s) => s.submitting)
  const errorCount = useFormoState(form, (s) => Object.keys(s.errors).length)
  return <Button title={submitting ? 'Saving…' : 'Save'} disabled={!dirty} onPress={() => form.submit()} />
}

function Greeting({ form }) {
  const name = useFormoValue<string>(form, 'name')             // re-renders when `name` changes
  return <Text>Hello {name}</Text>
}
```

- `useFormoState(form, selector, isEqual?)` re-renders only when the selected value changes. Selecting `s.values` or `(s) => s` re-renders on every change: fine for a debug panel, wasteful for a screen.
- `useFormoValue(form, path)` subscribes to one value. For a group, anything inside it counts.
- `useFormoField(handle)` gives a handle's current state, re-rendering when it changes. Every built-in control uses it, and it's what you'd use to build your own.

Put these hooks in small components next to what they show, not at the top of the screen.

## Handles

`form.fields.email` and `form.fields.phones.rows[0].fields.number` are **live, stable** handles: one object per path, whose getters read the current state. Pass them as props freely; they never break memoization. The `field` that controls, custom `component`s and `<FormoField>` children receive is a **snapshot** of that handle, and they re-render whenever it changes.

## Do / don't

- **Do** memoize your definition (`useMemo`, or define it outside the component). A new definition object with the same content costs only a comparison, but one containing functions created while rendering (inline `editable`, rule functions, components) differs every time and rebuilds the form's shape. Typed values are kept.
- **Do** give `<FormoField>` the handle (`form.fields.email`), not a copy of its state.
- **Don't** call `useFormoState(form, (s) => s.values)` in the screen component. Select what you render, where you render it.
- **Don't** return a new object or array from a selector unless you pass an `isEqual` (for example a shallow compare). Otherwise it re-renders on every change.

## Checking it on a device

The jsdom numbers show how much work React does, not how fast a particular phone runs it. Before shipping a large form, profile a **release** build (Hermes) on a mid-range Android device, with the Perf Monitor or Flashlight, and watch the JS frame rate while typing fast.
