import React, { useMemo } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { Formo, FormoForm, useFormo, type FormoControlProps, type FormoReadOnlyProps, type FormoValueContext } from 'formo-react-native'
import { StateInspector } from '../components/StateInspector'

/** A custom control that implements its own read-only view */
function StarRating({ field }: FormoControlProps) {
  const value = Number(field.value ?? 0)
  return (
    <View role="radiogroup" aria-label={field.node.label} style={styles.stars}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} role="radio" aria-checked={value === n} aria-label={`${n} stars`} onPress={() => field.setValue(n)}>
          <Text style={[styles.star, n <= value && styles.starOn]}>★</Text>
        </Pressable>
      ))}
    </View>
  )
}
StarRating.readOnly = ({ field }: FormoReadOnlyProps) => (
  <Text style={[styles.star, styles.starOn]}>{'★'.repeat(Number(field.value ?? 0)) || '—'}</Text>
)

/** `editable` can be a function of the values: read-only while the order is locked */
const unlessLocked = ({ values }: FormoValueContext) => !values.locked

export default function ChoicesExample({ colorScheme = 'light' }: { colorScheme?: 'light' | 'dark' }) {
  const dark = colorScheme === 'dark'
  const definition = useMemo(
    () =>
      Formo.form('order')
        .add('locked', 'checkbox', { label: 'Lock the order (every field below becomes read-only)' })
        .add('size', 'select', {
          opts: { s: 'Small', m: 'Medium', l: 'Large' },
          message: 'No blank option: like a browser <select>, the first option is selected',
          editable: unlessLocked,
        })
        .add('crust', 'select', {
          blank: true,
          required: true,
          opts: { Classic: { thin: 'Thin', thick: 'Thick' }, Special: { stuffed: 'Stuffed' } },
          editable: unlessLocked,
        })
        .add('extras', 'select', {
          attr: { multiple: true },
          opts: ['garlic', 'chili oil', 'parmesan'],
          editable: unlessLocked,
        })
        .add('delivery', 'radios', {
          required: true,
          opts: [
            { value: 'pickup', label: 'Pick up' },
            { value: 'courier', label: 'Courier' },
            { value: 'drone', label: 'Drone (coming soon)', disabled: true },
          ],
          editable: unlessLocked,
        })
        .add('toppings', 'checkboxes', {
          rules: 'min_items:2',
          opts: { ham: 'Ham', olives: 'Olives', basil: 'Basil', pineapple: 'Pineapple' },
          editable: unlessLocked,
        })
        .add('rating', { component: StarRating, val: 4, label: 'Last order rating', editable: unlessLocked })
        .add('terms', 'checkbox', { label: 'I accept the terms', required: true, editable: unlessLocked })
        .add('sms', 'switch', true, { label: 'Text me when it ships', editable: unlessLocked })
        .add('order_id', { label: 'Order #', val: 'A-1042', editable: false, exclude: true })
        .add('save', 'button', { label: 'Place order', attr: { type: 'submit' } }),
    [],
  )

  const form = useFormo(definition, {
    onSubmit: async (values) => {
      await new Promise((r) => setTimeout(r, 250))
      return { saved: values }
    },
  })

  return (
    <View style={[styles.card, dark && styles.cardDark]}>
      <Text style={[styles.cardTitle, dark && styles.textDark]}>Selects, Radios, Checkboxes & Read-only</Text>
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
  stars: {
    flexDirection: 'row',
    gap: 4,
  },
  star: {
    fontSize: 24,
    color: '#d1d5db',
  },
  starOn: {
    color: '#f59e0b',
  },
})
