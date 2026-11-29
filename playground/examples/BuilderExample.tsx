import React, { useMemo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { FormoForm, useFormo, type FormoDefinition } from 'formo-react-native'
import { StateInspector } from '../components/StateInspector'

export default function BuilderExample({ colorScheme = 'light' }: { colorScheme?: 'light' | 'dark' }) {
  const dark = colorScheme === 'dark'
  const definition = useMemo<FormoDefinition>(
    () => ({
      alias: 'signup',
      fields: {
        name: { driver: 'text', required: true, placeholder: 'Ada Lovelace' },
        email: { driver: 'input|email', required: true, rules: 'email', placeholder: 'ada@example.com' },
        password: { driver: 'input|password', required: true, rules: 'min:8' },
        newsletter: { driver: 'switch', val: true, label: 'Send product updates' },
        save: { driver: 'button', label: 'Create account', attr: { type: 'submit' } },
      },
    }),
    [],
  )

  const form = useFormo(definition, {
    onSubmit: async (values) => {
      await new Promise((r) => setTimeout(r, 250))
      return { saved: values, changed: form.getDirty() }
    },
  })

  return (
    <View style={[styles.card, dark && styles.cardDark]}>
      <Text style={[styles.cardTitle, dark && styles.textDark]}>Forms as Objects + Validation + Outcomes</Text>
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
