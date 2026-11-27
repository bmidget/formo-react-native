import { createElement } from 'react'
import { Text } from 'react-native'
import { Formo } from '../../src/core/builder'
import { flattenOptions } from '../../src/core/options'
import { formoTestID } from '../../src/components/ids'
import type { FieldNode, FormoControlProps, FormoReadOnlyProps, FormoValueContext } from '../../src/types'

/** A custom control: shows its value, pressing it adds one */
export function Counter({ field }: FormoControlProps) {
  return createElement(
    Text,
    { testID: formoTestID(field), onPress: () => field.setValue(Number(field.value || 0) + 1) },
    `custom:${JSON.stringify(field.value)}`,
  )
}
/** Its own read-only view */
Counter.readOnly = ({ field, text }: FormoReadOnlyProps) => createElement(Text, { testID: formoTestID(field) }, `readonly:${text}`)

/** A custom control without a read-only view (the default one is used) */
export function Plain({ field }: FormoControlProps) {
  return createElement(Text, { testID: formoTestID(field), onPress: () => field.setValue(`${field.value ?? ''}+`) }, `plain:${JSON.stringify(field.value)}`)
}

/**
 * One form with every feature the reactivity layer has to route:
 * fields of every driver, `editable` functions (form-wide and row-relative),
 * checklists (own rules and a cross-field `@ref`), subforms (nested, and a
 * `namespaces: false` one), a blueprint whose rows hold a subform and another
 * blueprint, group rules, `min` / `max`, a button.
 */
export function kitchenSink() {
  return Formo.form({ alias: 'ks' })
    .add('name', { required: true })
    .add('password', 'input|password', { checklist: true, rules: 'min:4|numbers' })
    .add('confirm', 'input|password', { checklist: true, rules: 'confirmed:@password' })
    .add('locked', 'checkbox')
    .add('nickname', { editable: ({ values }: FormoValueContext) => !values.locked })
    .add('rating', { component: Counter, val: 1, editable: ({ values }: FormoValueContext) => !values.locked })
    .add('color', 'select', { opts: ['red', 'green', 'blue'] })
    .add('size', 'select', { blank: true, opts: { s: 'Small', m: 'Medium' } })
    .add('tags', 'select', { attr: { multiple: true }, opts: ['x', 'y', 'z'] })
    .add('plan', 'radios', { opts: ['free', 'pro', { value: 'old', label: 'Old', disabled: true }] })
    .add('toppings', 'checkboxes', { opts: ['ham', 'olives', 'basil'], rules: 'max_items:2|min_items:1', errorDisplay: 'all' })
    .add('news', 'switch')
    .add(
      'address',
      Formo.form({ rules: [(a: { city: string }) => !!a.city || 'City please'] })
        .add('street')
        .add('city')
        .add('geo', Formo.group().add('lat', { rules: 'numeric' })),
    )
    .add(Formo.group('contact', { config: { namespaces: false } }).add('email', 'input|email', { rules: 'email' }))
    .add(
      Formo.group('phones', {
        min: 1,
        max: 4,
        rowLabel: 'Phone :index',
        rules: [(rows: Array<{ type: string }>) => rows.filter((r) => r.type === 'mobile').length <= 2 || 'Two mobiles at most'],
      })
        .addGroup('type', 'select', { mobile: 'Mobile', home: 'Home', work: 'Work' }, 'mobile')
        .add('number', { required: true })
        .add('note', { editable: ({ parentValues }: FormoValueContext) => parentValues.type !== 'work' })
        .add('meta', Formo.group().add('tag'))
        .add('score', { component: Plain, editable: ({ parentValues }: FormoValueContext) => parentValues.type !== 'home' })
        .add(Formo.group('ext', { max: 3, rowLabel: 'Ext :index' }).add('n', { rules: 'digits:3' }).padBlueprint(0))
        .padBlueprint([{ number: '111' }, { type: 'home', number: '222', ext: [{ n: '001' }] }]),
    )
    .add('save', 'button', { label: 'Save', attr: { type: 'submit' } })
}

/** Deterministic PRNG (mulberry32) — a failing seed replays exactly */
export function rng(seed: number) {
  let a = seed >>> 0
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  return {
    next,
    int: (n: number) => Math.floor(next() * n),
    pick: <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)],
    chance: (p: number) => next() < p,
  }
}
export type Rng = ReturnType<typeof rng>

const TEXTS = ['', 'a', 'ab', 'abcd', 'abc1', 'Secret1', '555', '001', '12', 'x y', 'Oslo']

/** A random value a user (or an API call) could give a field — including invalid ones */
export function randomValue(node: FieldNode, r: Rng): unknown {
  const values = flattenOptions(node.options).map((o) => o.value)
  switch (node.driver) {
    case 'checkbox':
    case 'switch':
      return r.chance(0.5)
    case 'select':
      if (node.attr.multiple) return values.filter(() => r.chance(0.5))
      return r.chance(0.8) ? r.pick(values) : r.pick([null, '', 'junk'])
    case 'radios':
      return r.chance(0.85) ? r.pick(values) : null
    case 'checkboxes':
      return values.filter(() => r.chance(0.4))
    default:
      return r.pick(TEXTS)
  }
}

/**
 * Seeds for the random suites: `FORMO_SEED=1234` replays one (from a failure
 * message), `FORMO_SEEDS=200` runs more (nightly), else `count` from `base`.
 */
export function seeds(base: number, count: number): number[] {
  const env = typeof process !== 'undefined' ? process.env : {}
  if (env.FORMO_SEED) return [Number(env.FORMO_SEED)]
  const n = env.FORMO_SEEDS ? Number(env.FORMO_SEEDS) : count
  return Array.from({ length: n }, (_, i) => base + i)
}
