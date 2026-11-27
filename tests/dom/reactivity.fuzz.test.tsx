import React from 'react'
import { describe, expect, it } from 'vitest'
import { flattenOptions, formoTestID, isHidden, useFormo, type FormoController } from '../../src'
import type { TreeItem } from '../../src/core/tree'
import { toSegments } from '../../src/core/utils'
import { kitchenSink, randomValue, rng, seeds, type Rng } from '../fixtures/kitchenSink'
import { STRICT, press, render, run, settle, typeIn } from './helpers'
import { OracleHarness, SURFACES, checkDom, checkObservers, observed, rowElements } from './oracle'

/**
 * Seeded random sequences of real interactions (typing, pressing choices,
 * picking select options, add / remove buttons, submitting) and API calls
 * (`val`, `load`, `reset`, `setErrors`, `validate`) on a form with every
 * feature. After each step, the UI oracle checks every hook subscriber and
 * every rendered control against a fresh read of the state, and that rows
 * which survived kept their DOM nodes.
 */

const SEEDS = STRICT ? seeds(11, 4) : seeds(1, 8)
const STEPS = 30

/** Interactions go through one surface or the other (the form, or the custom layout) */
let surface: ParentNode = document
const byTestID = (id: string) => surface.querySelector(`[data-testid="${CSS.escape(id)}"]`) as HTMLElement | null
/** Modal options live outside the surfaces (a portal) */
const inDocument = (id: string) => document.querySelector(`[data-testid="${CSS.escape(id)}"]`) as HTMLElement | null

function fields(form: FormoController, accept: (item: TreeItem) => boolean) {
  return [...form.store.items.values()].filter((i) => i.kind === 'field' && accept(i) && byTestID(formoTestID(form.store.snapshot(i.path))))
}

async function randomStep(form: FormoController, r: Rng): Promise<string> {
  const { store } = form
  const snap = (path: string) => store.snapshot(path)
  const editable = (i: TreeItem) => snap(i.path).editable && !isHidden(i.node)
  const where = r.pick(SURFACES)
  surface = document.querySelector(`[data-testid="${where}"]`)!
  const roll = r.next()

  if (roll < 0.28) {
    const list = fields(form, (i) => editable(i) && !i.node.component && (i.node.driver === 'input' || i.node.driver === 'textarea'))
    if (list.length) {
      const item = r.pick(list)
      const text = String(randomValue(item.node, r))
      await typeIn(byTestID(formoTestID(snap(item.path))) as HTMLInputElement, text)
      return `type ${item.path} "${text}" (${where})`
    }
  }
  if (roll < 0.42) {
    const list = fields(form, (i) => editable(i) && (!!i.node.component || ['checkbox', 'switch', 'radios', 'checkboxes'].includes(i.node.driver)))
    if (list.length) {
      const item = r.pick(list)
      const id = formoTestID(snap(item.path))
      if (item.node.driver === 'checkbox' || item.node.component) await press(byTestID(id)!)
      else if (item.node.driver === 'switch') await press(byTestID(id)!.querySelector('input')!)
      else {
        const i = r.int(flattenOptions(item.node.options).length)
        await press(byTestID(`${id}-option-${i}`)!)
        return `press ${item.path} option ${i} (${where})`
      }
      return `press ${item.path} (${where})`
    }
  }
  if (roll < 0.52) {
    const list = fields(form, (i) => editable(i) && i.node.driver === 'select')
    if (list.length) {
      const item = r.pick(list)
      const id = formoTestID(snap(item.path))
      await press(byTestID(id)!)
      const count = flattenOptions(item.node.options).length
      const choice = item.node.blank && r.chance(0.2) ? 'blank' : String(r.int(count))
      const option = inDocument(`${id}-option-${choice}`)
      if (option) await press(option)
      if (item.node.attr.multiple) {
        const done = [...document.querySelectorAll('[role="button"]')].find((b) => b.textContent === 'Done')
        if (done) await press(done)
      }
      return `select ${item.path} option ${choice} (${where})`
    }
  }
  if (roll < 0.6) {
    const adds = [...store.items.values()].filter((i) => i.kind === 'blueprint' && byTestID(formoTestID(snap(i.path), 'add')))
    if (adds.length) {
      const bp = r.pick(adds)
      await press(byTestID(formoTestID(snap(bp.path), 'add'))!)
      return `press add ${bp.path} (${where})`
    }
  }
  if (roll < 0.68) {
    const removes = [...surface.querySelectorAll('[data-testid$="-remove"]')] as HTMLElement[]
    if (removes.length) {
      const button = r.pick(removes)
      await press(button)
      return `press ${button.getAttribute('data-testid')} (${where})`
    }
  }
  // API calls
  const leaves = store.leaves.filter((l) => l.node.driver !== 'button')
  const which = r.int(8)
  if (which === 0) {
    const leaf = r.pick(leaves)
    const value = randomValue(leaf.node, r)
    await run(() => form.val(leaf.path, value))
    return `val(${leaf.path}, ${JSON.stringify(value)})`
  }
  if (which === 1) {
    const rows = Array.from({ length: 1 + r.int(4) }, () => ({ number: r.pick(['1', '']), type: r.pick(['home', 'work', 'mobile']), ext: r.chance(0.3) ? [{ n: '123' }] : [] }))
    await run(() => form.val('phones', rows))
    return `val(phones, ${JSON.stringify(rows)})`
  }
  if (which === 2) {
    const next = { name: r.pick(['Ann', '']), locked: r.chance(0.5), address: { city: r.pick(['', 'Oslo']) } }
    await run(() => form.load(next))
    return `load(${JSON.stringify(next)})`
  }
  if (which === 3) {
    await run(() => form.reset())
    return 'reset()'
  }
  if (which === 4) {
    const input: Record<string, unknown> = {}
    for (const leaf of leaves.filter(() => r.chance(0.2))) input[toSegments(leaf.path).join('.')] = r.chance(0.3) ? ['Bad', 'Worse'] : 'Bad'
    if (r.chance(0.3)) input.phones = { ':self': 'Bad rows' }
    if (r.chance(0.2)) input[':self'] = 'Form error'
    await run(() => form.setErrors(input))
    return `setErrors(${JSON.stringify(input)})`
  }
  if (which === 5) {
    await run(() => form.validate())
    return 'validate()'
  }
  if (which === 6) {
    await press(byTestID(formoTestID(snap('save')))!)
    return 'press save'
  }
  const leaf = r.pick(leaves)
  await run(() => store.handleAt(leaf.path).setBlur())
  return `setBlur(${leaf.path})`
}

describe('UI reactivity oracle (seeded random interactions)', () => {
  for (const seed of SEEDS) {
    it(`seed ${seed}: ${STEPS} steps — every subscriber and control shows the current state`, async () => {
      observed.clear()
      const r = rng(seed)
      let form!: FormoController
      const definition = kitchenSink()
      function Host() {
        form = useFormo(definition)
        return <OracleHarness form={form} />
      }
      await render(<Host />)
      await settle()
      checkObservers(form, `seed ${seed}, initial render`)
      checkDom(form, `seed ${seed}, initial render`)

      const log: string[] = []
      for (let step = 0; step < STEPS; step++) {
        const rowsBefore = rowElements(form)
        const label = await randomStep(form, r)
        await settle()
        log.push(label)
        const where = `seed ${seed}, step ${step}: ${label}\n  history: ${log.slice(-6).join(' → ')}`
        checkObservers(form, where)
        checkDom(form, where)
        // Rows that survived kept their DOM nodes (stable keys — what users typed and focus stay put)
        const rowsAfter = rowElements(form)
        for (const [key, el] of rowsBefore) {
          if (rowsAfter.has(key)) expect(rowsAfter.get(key), `row ${key} was re-mounted — ${where}`).toBe(el)
        }
      }
    }, 120_000)
  }
})
