# Theming & UI Libraries

Formo is **not a UI component library** — it ships with clean defaults, and `defineTheme()` + `defineControl()` let you wire in any React Native UI kit while keeping one form object.

Switch themes below to see the exact same `Formo` definition rendered with the default theme, **React Native Reusables** (shadcn for React Native), and **React Native Paper** (Material Design 3):

<Demo name="ThemingExample" />

## React Native Reusables (`shadcn` for React Native)

[React Native Reusables](https://rnr-docs.vercel.app/) brings shadcn/ui components (`~/components/ui/input`, `~/components/ui/switch`, `~/components/ui/button`) to React Native with NativeWind:

```tsx
import { defineControl, defineTheme } from 'formo-react-native'
import { Input } from '~/components/ui/input'
import { Switch } from '~/components/ui/switch'
import { Button } from '~/components/ui/button'
import { Text } from '~/components/ui/text'

export const rnrTheme = defineTheme({
  components: {
    input: defineControl({
      component: Input,
      model: { prop: 'value', event: 'onChangeText', get: (v) => (v == null ? '' : String(v)) },
      props: (field) => ({
        placeholder: field.node.placeholder,
        className: field.invalid ? 'border-destructive' : undefined,
      }),
    }),
    switch: defineControl({
      component: Switch,
      model: { prop: 'checked', event: 'onCheckedChange' },
    }),
    button: ({ field }) => (
      <Button onPress={() => void field.form.submit()}>
        <Text>{field.node.label}</Text>
      </Button>
    ),
  },
})
```

## React Native Paper (Material Design 3)

[React Native Paper](https://reactnativepaper.com/)’s `<TextInput mode="outlined">` renders its own floating label, so pair `defineControl()` with a `field` view that skips the external label for text inputs:

```tsx
import { defineControl, defineTheme } from 'formo-react-native'
import { Button, Switch, TextInput } from 'react-native-paper'

export const paperTheme = defineTheme({
  views: {
    field: ({ formo, slots }) => (
      <View style={{ marginBottom: 16 }}>
        {formo.node.driver !== 'input' && formo.node.driver !== 'button' ? slots.label : null}
        {slots.input}
        {slots.errors}
      </View>
    ),
  },
  components: {
    input: defineControl({
      component: TextInput,
      model: { prop: 'value', event: 'onChangeText', get: (v) => (v == null ? '' : String(v)) },
      props: (field) => ({
        mode: 'outlined',
        label: field.node.label,
        error: field.invalid,
      }),
    }),
    switch: defineControl({
      component: Switch,
      model: { prop: 'value', event: 'onValueChange' },
    }),
    button: ({ field }) => (
      <Button mode="contained" onPress={() => void field.form.submit()}>
        {field.node.label}
      </Button>
    ),
  },
})
```

Apply any theme app-wide with `<FormoProvider theme={rnrTheme}>` or per form with `<FormoForm form={form} theme={paperTheme} />`.
