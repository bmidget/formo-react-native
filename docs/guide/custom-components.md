# Custom Components, Slots & Views

`formo-react-native` mirrors `formo-vue`'s component and slot model so you can swap any control, wrap any region, or replace a field's entire view without losing validation or state.

## 1. Plain `{ value, onChange }` Components

A custom control doesn't need any Formo imports. Formo passes `value`, `onChange`, `onBlur`, `editable`, `disabled`, `invalid`, and any field `props`:

```tsx
function StarRating({ value = 0, onChange, max = 5 }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} onPress={() => onChange?.(n)}>
          <Text>{n <= value ? '★' : '☆'}</Text>
        </Pressable>
      ))}
    </View>
  )
}
```

## 2. Third-Party Controls with `defineControl()` & `<FormoProvider>`

When a library component uses different prop/event names (e.g. `current` / `onStep`), wrap it once with `defineControl()` and register it in `<FormoProvider>` (or `<FormoForm components={...}>`):

```tsx
<FormoProvider
  components={{
    stepper: defineControl({
      component: Stepper,
      model: { prop: 'current', event: 'onStep' },
    }),
  }}
>
  <FormoForm form={form} />
</FormoProvider>
```

## 3. Region Slots & Bare Part Components

- **Region slots (`slots`):** Override just `label`, `input`, `help`, `checklist`, or `errors` on `<FormoField>` or `<FormoForm>`:
  ```tsx
  <FormoField field={form.fields.price} slots={{ input: () => <FormoInput /> }} />
  <FormoForm form={form} slots={{ 'price.input': () => <FormoInput /> }} />
  ```
- **Bare part components:** Inside `<FormoField>`, `<FormoLabel />`, `<FormoInput />`, `<FormoHelp />`, `<FormoChecklist />`, and `<FormoErrors />` automatically read their field from context — no need to pass `field` again.
- **`<FormoRest />`:** Renders every remaining field you haven't placed manually.

<Demo name="CustomComponentsExample" />
