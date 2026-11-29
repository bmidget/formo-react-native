import React, { useMemo, useState } from 'react'
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native'
import {
  Formo,
  FormoForm,
  defineControl,
  defineTheme,
  useFormo,
  useFormoColorScheme,
  type FormoFieldHandle,
  type FormoFieldViewProps,
} from 'formo-react-native'
import { StateInspector } from '../components/StateInspector'

/* -------------------------------------------------------------------------- */
/*  1. React Native Reusables (shadcn-style) stubbed theme                    */
/* -------------------------------------------------------------------------- */

function RnrInput({
  value,
  onChangeText,
  onBlur,
  placeholder,
  invalid,
}: {
  value?: string
  onChangeText?: (t: string) => void
  onBlur?: () => void
  placeholder?: string
  invalid?: boolean
}) {
  const dark = useFormoColorScheme() === 'dark'
  return (
    <TextInput
      value={value ?? ''}
      onChangeText={onChangeText}
      onBlur={onBlur}
      placeholder={placeholder}
      placeholderTextColor={dark ? '#71717a' : '#a1a1aa'}
      style={[
        styles.rnrInput,
        dark && styles.rnrInputDark,
        invalid && styles.rnrInputInvalid,
      ]}
    />
  )
}

function RnrButton({ field }: { field: FormoFieldHandle }) {
  const dark = useFormoColorScheme() === 'dark'
  return (
    <Pressable
      onPress={() => void field.form.submit()}
      style={[styles.rnrBtn, dark && styles.rnrBtnDark]}
    >
      <Text style={[styles.rnrBtnText, dark && styles.rnrBtnTextDark]}>
        {field.node.label || String(field.node.alias)}
      </Text>
    </Pressable>
  )
}

function RnrFieldView({ formo, slots }: FormoFieldViewProps) {
  const dark = useFormoColorScheme() === 'dark'
  return (
    <View style={styles.rnrField}>
      {formo.node.label && formo.node.driver !== 'button' ? (
        <Text style={[styles.rnrLabel, dark && styles.rnrLabelDark]}>
          {formo.node.label}
          {formo.required ? ' *' : ''}
        </Text>
      ) : null}
      {slots.input}
      {slots.errors}
    </View>
  )
}

const rnrTheme = defineTheme({
  views: { field: RnrFieldView },
  components: {
    input: defineControl({
      component: RnrInput,
      model: { prop: 'value', event: 'onChangeText', get: (v) => (v == null ? '' : String(v)) },
      props: (field) => ({ placeholder: field.node.placeholder, invalid: field.invalid }),
    }),
    button: RnrButton,
  },
})

/* -------------------------------------------------------------------------- */
/*  2. React Native Paper (Material Design 3-style) stubbed theme             */
/* -------------------------------------------------------------------------- */

function PaperTextInput({
  value,
  onChangeText,
  onBlur,
  label,
  error,
}: {
  value?: string
  onChangeText?: (t: string) => void
  onBlur?: () => void
  label?: string
  error?: boolean
}) {
  const dark = useFormoColorScheme() === 'dark'
  return (
    <View style={[styles.paperBox, dark && styles.paperBoxDark, error && styles.paperBoxError]}>
      {label ? (
        <Text style={[styles.paperFloatingLabel, dark && styles.paperFloatingLabelDark, error && styles.paperErrorText]}>
          {label}
        </Text>
      ) : null}
      <TextInput
        value={value ?? ''}
        onChangeText={onChangeText}
        onBlur={onBlur}
        style={[styles.paperInput, dark && styles.paperInputDark]}
      />
    </View>
  )
}

function PaperSwitch({ value, onValueChange }: { value?: boolean; onValueChange?: (v: boolean) => void }) {
  return <Switch value={Boolean(value)} onValueChange={onValueChange} trackColor={{ true: '#6750a4', false: '#cbd5e1' }} />
}

function PaperButton({ field }: { field: FormoFieldHandle }) {
  return (
    <Pressable onPress={() => void field.form.submit()} style={styles.paperBtn}>
      <Text style={styles.paperBtnText}>{field.node.label || String(field.node.alias)}</Text>
    </Pressable>
  )
}

function PaperFieldView({ formo, slots }: FormoFieldViewProps) {
  const isTextInput = formo.node.driver === 'input' || formo.node.driver === 'textarea'
  return (
    <View style={styles.paperField}>
      {/* PaperTextInput renders its own floating label, so only show external label for non-text controls */}
      {!isTextInput && formo.node.driver !== 'button' ? slots.label : null}
      {slots.input}
      {slots.errors}
    </View>
  )
}

const paperTheme = defineTheme({
  views: { field: PaperFieldView },
  components: {
    input: defineControl({
      component: PaperTextInput,
      model: { prop: 'value', event: 'onChangeText', get: (v) => (v == null ? '' : String(v)) },
      props: (field) => ({
        label: field.node.label ? `${field.node.label}${field.required ? ' *' : ''}` : undefined,
        error: field.invalid,
      }),
    }),
    switch: defineControl({
      component: PaperSwitch,
      model: { prop: 'value', event: 'onValueChange' },
    }),
    button: PaperButton,
  },
})

/* -------------------------------------------------------------------------- */
/*  Example component — same Formo definition, 3 swappable themes             */
/* -------------------------------------------------------------------------- */

type ThemeId = 'default' | 'rnr' | 'paper'

export default function ThemingExample({ colorScheme = 'light' }: { colorScheme?: 'light' | 'dark' }) {
  const dark = colorScheme === 'dark'
  const [themeId, setThemeId] = useState<ThemeId>('default')

  const definition = useMemo(
    () =>
      Formo.form('account')
        .add('name', 'text', { required: true, placeholder: 'Ada Lovelace' })
        .add('email', 'input|email', { required: true, rules: 'email', placeholder: 'ada@example.com' })
        .add('newsletter', 'switch', true, { label: 'Product updates' })
        .add('save', 'button', { label: 'Save account', attr: { type: 'submit' } }),
    [],
  )

  const form = useFormo(definition, {
    onSubmit: (values) => ({ saved: values, theme: themeId }),
  })

  const activeTheme = themeId === 'rnr' ? rnrTheme : themeId === 'paper' ? paperTheme : undefined

  return (
    <View style={[styles.card, dark && styles.cardDark]}>
      <Text style={[styles.cardTitle, dark && styles.textDark]}>Same Form, Three Themes</Text>
      <View style={styles.pills}>
        {(
          [
            ['default', 'Default'],
            ['rnr', 'RN Reusables (shadcn)'],
            ['paper', 'RN Paper (Material)'],
          ] as const
        ).map(([id, label]) => {
          const active = themeId === id
          return (
            <Pressable
              key={id}
              onPress={() => setThemeId(id)}
              style={[styles.pill, dark && styles.pillDark, active && (dark ? styles.pillActiveDark : styles.pillActive)]}
            >
              <Text style={[styles.pillText, dark && styles.pillTextDark, active && (dark ? styles.pillTextActiveDark : styles.pillTextActive)]}>
                {label}
              </Text>
            </Pressable>
          )
        })}
      </View>

      <FormoForm form={form} theme={activeTheme} colorScheme={colorScheme} />
      <StateInspector form={form} dark={dark} />
    </View>
  )
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#ffffff', borderRadius: 10, padding: 20, borderWidth: 1, borderColor: '#e5e7eb' },
  cardDark: { backgroundColor: '#111827', borderColor: '#1f2937' },
  cardTitle: { fontSize: 17, fontWeight: '600', marginBottom: 12, color: '#111827' },
  textDark: { color: '#f9fafb' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  pill: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 6, backgroundColor: '#f3f4f6' },
  pillDark: { backgroundColor: '#1f2937' },
  pillActive: { backgroundColor: '#111827' },
  pillActiveDark: { backgroundColor: '#f9fafb' },
  pillText: { fontSize: 12, fontWeight: '500', color: '#374151' },
  pillTextDark: { color: '#d1d5db' },
  pillTextActive: { color: '#ffffff' },
  pillTextActiveDark: { color: '#111827' },

  // React Native Reusables (shadcn) styles
  rnrField: { marginBottom: 14 },
  rnrLabel: { fontSize: 13, fontWeight: '600', color: '#09090b', marginBottom: 6, letterSpacing: -0.1 },
  rnrLabelDark: { color: '#fafafa' },
  rnrInput: {
    borderWidth: 1,
    borderColor: '#e4e4e7',
    backgroundColor: '#ffffff',
    color: '#09090b',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
  },
  rnrInputDark: { borderColor: '#27272a', backgroundColor: '#09090b', color: '#fafafa' },
  rnrInputInvalid: { borderColor: '#ef4444' },
  rnrBtn: { backgroundColor: '#18181b', borderRadius: 6, paddingVertical: 10, alignItems: 'center' },
  rnrBtnDark: { backgroundColor: '#fafafa' },
  rnrBtnText: { color: '#fafafa', fontSize: 14, fontWeight: '600' },
  rnrBtnTextDark: { color: '#18181b' },

  // React Native Paper (Material 3) styles
  paperField: { marginBottom: 16 },
  paperBox: {
    borderWidth: 1.5,
    borderColor: '#79747e',
    borderRadius: 4,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 8,
    backgroundColor: '#ffffff',
  },
  paperBoxDark: { borderColor: '#938f99', backgroundColor: '#1c1b1f' },
  paperBoxError: { borderColor: '#b3261e' },
  paperFloatingLabel: { fontSize: 11, fontWeight: '500', color: '#6750a4', marginBottom: 2 },
  paperFloatingLabelDark: { color: '#d0bcff' },
  paperErrorText: { color: '#b3261e' },
  paperInput: { fontSize: 15, color: '#1c1b1f', padding: 0 },
  paperInputDark: { color: '#e6e1e5' },
  paperBtn: { backgroundColor: '#6750a4', borderRadius: 20, paddingVertical: 10, alignItems: 'center' },
  paperBtnText: { color: '#ffffff', fontSize: 14, fontWeight: '600', letterSpacing: 0.2 },
})
