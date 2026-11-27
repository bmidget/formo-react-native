import React, { useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Formo, FormoForm, useFormo } from 'formo-react-native'
import { StateInspector } from '../components/StateInspector'

export default function ChecklistExample({ colorScheme = 'light' }: { colorScheme?: 'light' | 'dark' }) {
  const dark = colorScheme === 'dark'
  const definition = useMemo(
    () =>
      Formo.form({ alias: 'account' })
        .add('password', 'input|password', {
          checklist: true,
          // Laravel's Password::min(8)->mixedCase()->numbers()->symbols()
          rules: 'required|min:8|mixed_case|numbers|symbols',
        })
        .add('password_confirmation', 'input|password', {
          label: 'Confirm password',
          rules: 'required|confirmed:@password',
        })
        .add(
          Formo.group('compare', { label: 'Same rules, three displays' })
            .add('handle_first', { label: 'Handle', message: "errorDisplay: 'first' (default)", rules: 'required|min:4|alpha_dash|max:12' })
            .add('handle_all', { label: 'Handle', message: "errorDisplay: 'all'", errorDisplay: 'all', rules: 'required|min:4|alpha_dash|max:12' })
            .add('handle_checklist', {
              label: 'Handle',
              message: "errorDisplay: 'checklist' — with custom requirement labels",
              errorDisplay: 'checklist',
              requirements: { min: '4 characters or more', max: '12 characters at most' },
              rules: ['required', 'min:4', { rule: 'regex', params: [/^[\w-]*$/], label: 'No spaces or symbols (- and _ are fine)' }, 'max:12'],
            }),
        )
        .add('create', 'button', { label: 'Create account', attr: { type: 'submit' } }),
    [],
  )

  const form = useFormo(definition, { onSubmit: (values) => ({ created: values }) })

  return (
    <View style={[styles.card, dark && styles.cardDark]}>
      <Text style={[styles.cardTitle, dark && styles.textDark]}>Error Display & Checklists</Text>
      <FormoForm form={form} colorScheme={colorScheme} />
      <StateInspector form={form} dark={dark} />
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  cardDark: {
    backgroundColor: '#111827',
    borderColor: '#1f2937',
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 16,
    color: '#111827',
  },
  textDark: {
    color: '#f9fafb',
  },
})
