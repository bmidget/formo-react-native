import React, { useMemo } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import {
  Formo,
  FormoErrors,
  FormoField,
  FormoForm,
  FormoInput,
  FormoLabel,
  FormoProvider,
  FormoRest,
  defineControl,
  useFormo,
  useFormoColorScheme,
  type FormoFieldViewProps,
} from 'formo-react-native'
import { StateInspector } from '../components/StateInspector'

/** Plain React Native component — knows nothing about Formo, just { value, onChange } */
function StarRating({ value = 0, onChange, max = 5 }: { value?: number; onChange?: (v: number) => void; max?: number }) {
  return (
    <View style={styles.stars}>
      {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
        <Pressable key={n} onPress={() => onChange?.(n)}>
          <Text style={[styles.star, { color: n <= value ? '#f59e0b' : '#9ca3af' }]}>★</Text>
        </Pressable>
      ))}
      <Text style={styles.starCount}>{`${value} / ${max}`}</Text>
    </View>
  )
}

/** Third-party-style component with different prop/event names, adapted via defineControl() */
function Stepper({ current = 0, onStep }: { current?: number; onStep?: (v: number) => void }) {
  return (
    <View style={styles.stepper}>
      <Pressable onPress={() => onStep?.(Math.max(0, current - 10))} style={styles.stepBtn}>
        <Text style={styles.stepBtnText}>-10</Text>
      </Pressable>
      <Text style={styles.stepVal}>{`$${current}`}</Text>
      <Pressable onPress={() => onStep?.(current + 10)} style={styles.stepBtn}>
        <Text style={styles.stepBtnText}>+10</Text>
      </Pressable>
    </View>
  )
}

/** Custom field view: wraps label, input, and errors in a card */
function CardFieldView({ formo, slots }: FormoFieldViewProps) {
  const dark = useFormoColorScheme() === 'dark'
  return (
    <View style={[styles.fieldCard, dark && styles.fieldCardDark]}>
      {slots.label}
      {slots.input}
      {slots.help}
      {slots.errors}
      {formo.invalid ? <Text style={styles.badge}>Needs attention</Text> : null}
    </View>
  )
}

export default function CustomComponentsExample({ colorScheme = 'light' }: { colorScheme?: 'light' | 'dark' }) {
  const dark = colorScheme === 'dark'
  const definition = useMemo(
    () =>
      Formo.form('review')
        .add('rating', { component: StarRating, props: { max: 5 }, val: 4, rules: 'required|min_value:1' })
        .add('budget', { component: 'stepper', val: 120 })
        .add('price', 'number', { val: '49', message: 'Region slot wraps bare <FormoInput />' })
        .add('notes', 'textarea', { view: CardFieldView, required: true, placeholder: 'Share your thoughts...' })
        .add('save', 'button', { label: 'Publish review', attr: { type: 'submit' } }),
    [],
  )

  const form = useFormo(definition, {
    onSubmit: (values) => ({ published: values }),
  })

  return (
    <FormoProvider
      components={{
        stepper: defineControl({
          component: Stepper,
          model: { prop: 'current', event: 'onStep' },
        }),
      }}
    >
      <View style={[styles.card, dark && styles.cardDark]}>
        <Text style={[styles.cardTitle, dark && styles.textDark]}>Custom Components, Slots & Views</Text>
        <FormoForm
          form={form}
          colorScheme={colorScheme}
          slots={{
            'price.input': () => (
              <View style={styles.addonRow}>
                <Text style={[styles.addonText, dark && styles.textDark]}>$</Text>
                <View style={styles.addonInput}>
                  <FormoInput />
                </View>
              </View>
            ),
          }}
        >
          {/* Full custom markup for rating using bare part components */}
          <FormoField field={form.fields.rating}>
            {() => (
              <View style={styles.ratingRow}>
                <FormoLabel style={styles.ratingLabel} />
                <StarRating value={Number(form.fields.rating.value ?? 0)} onChange={form.fields.rating.setValue} />
                <FormoErrors />
              </View>
            )}
          </FormoField>

          {/* Everything else (budget, price with slot wrapper, notes with CardFieldView, save) */}
          <FormoRest />
        </FormoForm>
        <StateInspector form={form} dark={dark} />
      </View>
    </FormoProvider>
  )
}

const styles = StyleSheet.create({
  card: { backgroundColor: '#ffffff', borderRadius: 10, padding: 20, borderWidth: 1, borderColor: '#e5e7eb' },
  cardDark: { backgroundColor: '#111827', borderColor: '#1f2937' },
  cardTitle: { fontSize: 17, fontWeight: '600', marginBottom: 16, color: '#111827' },
  textDark: { color: '#f9fafb' },
  stars: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  star: { fontSize: 22 },
  starCount: { fontSize: 13, color: '#6b7280', marginLeft: 6 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 6, backgroundColor: '#e5e7eb' },
  stepBtnText: { fontSize: 13, fontWeight: '600', color: '#111827' },
  stepVal: { fontSize: 15, fontWeight: '600', color: '#4f46e5', minWidth: 50, textAlign: 'center' },
  fieldCard: { padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#e5e7eb', backgroundColor: '#f9fafb', marginBottom: 14 },
  fieldCardDark: { borderColor: '#374151', backgroundColor: '#1f2937' },
  badge: { marginTop: 6, fontSize: 11, fontWeight: '600', color: '#ef4444' },
  addonRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  addonText: { fontSize: 16, fontWeight: '600', color: '#374151' },
  addonInput: { flex: 1 },
  ratingRow: { marginBottom: 14 },
  ratingLabel: { marginBottom: 4 },
})
