# Getting Started

`formo-react-native` brings Formo's **"forms as objects"** model to React Native.

## Installation

```bash
bun add formo-react-native
```

*(Requires `react` and `react-native` as peer dependencies.)*

## Forms as Objects & Live Validation

Define a form as a single nested object (or with `Formo.form(...).add(...)`), wire it with `useFormo()`, and render it with `<FormoForm>`:

<Demo name="BuilderExample" />

## Reading Changed Values (`getDirty()`)

Call `form.getDirty()` anywhere (for example inside `onSubmit`) to get a nested object containing only the fields whose values differ from the baseline — ideal for `PATCH` requests.
