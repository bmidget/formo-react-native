import React, { useMemo } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Formo, FormoForm, useFormo } from 'formo-react-native'
import { StateInspector } from '../components/StateInspector'

/**
 * Subforms (formo-vue syntax): a form added to a form becomes a namespaced
 * subform (driver "group"), groups nest recursively, `config: { namespaces: false }`
 * groups are visual only, and `rules` on a group run against its values object.
 */
export default function SubformsExample({ colorScheme = 'light' }: { colorScheme?: 'light' | 'dark' }) {
  const dark = colorScheme === 'dark'
  const definition = useMemo(() => {
    const address = () =>
      Formo.form()
        .add('street')
        .add('city')
        .add('zip', { rules: [['regex', [/^\d{5}$/]]], errorMessages: { regex: 'Zip must be 5 digits' } })

    return (
      Formo.form({ alias: 'user' })
        .add('first_name', { required: true })
        .add('last_name', { required: true })
        // Adding a form to a form makes it a namespaced subform: values.address.street
        .add('address', address().set('message', 'Billing address'))
        // namespaces: false → a visual group only: values.email, values.phone
        .add(
          Formo.group('contact', { label: 'Contact (not namespaced)', config: { namespaces: false } })
            .add('email', 'input|email', { rules: 'email' })
            .add('phone', 'input|tel'),
        )
        // Recursive: a subform inside a subform, with a group rule over its values
        .add(
          Formo.group('shipping', {
            message: 'Subform with a nested subform — and a group rule: a recipient or a company',
            rules: [(v: { recipient: string; company: string }) => !!v.recipient || !!v.company || 'Give a recipient or a company'],
          })
            .add('recipient')
            .add('company')
            .add('address', address()),
        )
        .add('save', 'button', { label: 'Save', attr: { type: 'submit' } })
    )
  }, [])

  const form = useFormo(definition, { onSubmit: (values) => ({ saved: values }) })

  return (
    <View style={[styles.card, dark && styles.cardDark]}>
      <Text style={[styles.cardTitle, dark && styles.textDark]}>Subforms (recursive)</Text>
      <FormoForm form={form} colorScheme={colorScheme} />
      <View style={styles.actions}>
        <Pressable
          role="button"
          onPress={() =>
            // What a Laravel 422 sends: dotted keys, `:self` for a group's own error
            form.setErrors({
              'address.zip': ['This zip code does not exist.'],
              'shipping.address.city': 'We do not ship there yet.',
              shipping: { ':self': 'Shipping is paused this week.' },
            })
          }
          style={[styles.action, dark && styles.actionDark]}
        >
          <Text style={[styles.actionText, dark && styles.textDark]}>Simulate server errors</Text>
        </Pressable>
        <Pressable
          role="button"
          onPress={() => form.load({ address: { street: '221B Baker St', city: 'London', zip: '12345' }, email: 'sherlock@example.com' })}
          style={[styles.action, dark && styles.actionDark]}
        >
          <Text style={[styles.actionText, dark && styles.textDark]}>Load values</Text>
        </Pressable>
        <Pressable role="button" onPress={() => form.reset()} style={[styles.action, dark && styles.actionDark]}>
          <Text style={[styles.actionText, dark && styles.textDark]}>Reset</Text>
        </Pressable>
      </View>
      <Text style={[styles.note, dark && styles.noteDark]}>
        {`form.field('zip').path → ${form.field('zip')?.path}  ·  form.fields.shipping.fields.address.fields.city.path → ${
          form.fields.shipping.fields?.address.fields?.city.path
        }`}
      </Text>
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
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  action: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  actionDark: {
    borderColor: '#374151',
  },
  actionText: {
    fontSize: 13,
    color: '#111827',
  },
  note: {
    marginTop: 12,
    fontSize: 12,
    fontFamily: 'monospace',
    color: '#6b7280',
  },
  noteDark: {
    color: '#9ca3af',
  },
})
