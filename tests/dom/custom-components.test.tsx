import React from 'react'
import { Pressable, Text, View } from 'react-native'
import { describe, expect, it } from 'vitest'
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
  defineTheme,
  useFormo,
  type FormoFieldViewProps,
} from '../../src/index'
import { press, render } from './helpers'

function StarRating({ value = 0, onChange, max = 5 }: { value?: number; onChange?: (v: number) => void; max?: number }) {
  return (
    <View testID="star-rating">
      {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
        <Pressable key={n} testID={`star-${n}`} onPress={() => onChange?.(n)}>
          <Text>{n <= value ? '★' : '☆'}</Text>
        </Pressable>
      ))}
    </View>
  )
}

function WeirdSlider({ current = 0, onPick }: { current?: number; onPick?: (v: number) => void }) {
  return (
    <Pressable testID="weird-slider" onPress={() => onPick?.(current + 10)}>
      <Text>{`val:${current}`}</Text>
    </Pressable>
  )
}

function CardFieldView({ formo, slots }: FormoFieldViewProps) {
  return (
    <View testID={`card-view-${formo.path}`}>
      {slots.label}
      {slots.input}
      {slots.errors}
    </View>
  )
}

describe('custom components, slots, views, and FormoRest', () => {
  it('supports plain { value, onChange } components and defineControl() via FormoProvider', async () => {
    const def = Formo.form('review')
      .add('rating', { component: StarRating, props: { max: 5 }, val: 2 })
      .add('budget', { component: 'slider', val: 20 })

    let controller!: ReturnType<typeof useFormo>
    function Host() {
      controller = useFormo(def)
      return (
        <FormoProvider
          components={{
            slider: defineControl({
              component: WeirdSlider,
              model: { prop: 'current', event: 'onPick' },
            }),
          }}
        >
          <FormoForm form={controller} />
        </FormoProvider>
      )
    }

    await render(<Host />)
    await press(document.querySelector('[data-testid="star-4"]')!)
    await press(document.querySelector('[data-testid="weird-slider"]')!)

    expect(controller.values.rating).toBe(4)
    expect(controller.values.budget).toBe(30)
  })

  it('supports region slots, bare part components, custom views, and FormoRest', async () => {
    const def = Formo.form('profile')
      .add('price', 'number', { val: '10' })
      .add('email', 'input|email', { required: true })
      .add('bio', 'textarea', { view: CardFieldView })

    let controller!: ReturnType<typeof useFormo>
    function ProperHost() {
      controller = useFormo(def)
      return (
        <FormoForm
          form={controller}
          slots={{
            'price.input': () => (
              <View testID="price-addon">
                <Text>$</Text>
                <FormoInput />
              </View>
            ),
          }}
        >
          <FormoField field={controller.fields.email}>
            {() => (
              <View testID="custom-email-layout">
                <FormoLabel />
                <FormoInput />
                <FormoErrors />
              </View>
            )}
          </FormoField>
          <FormoRest />
        </FormoForm>
      )
    }

    await render(<ProperHost />)
    expect(document.querySelector('[data-testid="custom-email-layout"]')).not.toBeNull()
    expect(document.querySelector('[data-testid="price-addon"]')).not.toBeNull()
    expect(document.querySelector('[data-testid="card-view-bio"]')).not.toBeNull()
    // `email` was placed manually, so it must only appear once (inside custom-email-layout)
    expect(document.querySelectorAll('[data-testid="profile-email"]')).toHaveLength(1)
  })

  it('supports defineTheme() for bundling custom views and driver components', async () => {
    const cardTheme = defineTheme({
      views: { field: CardFieldView },
      components: {
        slider: defineControl({
          component: WeirdSlider,
          model: { prop: 'current', event: 'onPick' },
        }),
      },
    })

    const def = Formo.form('themed').add('budget', { component: 'slider', val: 15 })
    await render(<FormoForm form={def} theme={cardTheme} />)
    expect(document.querySelector('[data-testid="card-view-budget"]')).not.toBeNull()
    expect(document.querySelector('[data-testid="weird-slider"]')?.textContent).toBe('val:15')
  })
})
