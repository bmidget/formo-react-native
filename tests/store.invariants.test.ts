import { describe, expect, it } from 'vitest'
import { fitValues, submittableValues, validateGroups, validateLeaves } from '../src/core/fields'
import { buildInitialValues, rowDefaults } from '../src/core/normalize'
import { FormoStore } from '../src/core/store'
import { buildTree, flattenTree, leavesOf, type TreeBlueprint } from '../src/core/tree'
import { deepClone, deepEqual, deepMerge, getPath, setPath, toSegments } from '../src/core/utils'
import { describeFromStateJSON, describeJSON } from './fixtures/describe'
import { kitchenSink, randomValue, rng, seeds, type Rng } from './fixtures/kitchenSink'

/**
 * Reactivity invariants of the store, checked after every step of seeded random
 * sequences — independent of how notifications are routed internally:
 *
 *  1. Snapshot caches are never stale: every cached snapshot equals a fresh read
 *  2. No missed notification: a path whose visible state (or value) changed was notified;
 *     a container whose handles changed was notified; form-wide state changes reach `subscribeAll`
 *  3. Values equal a naive model (deep clone + full recompute on every step)
 *  4. `dirty` equals a naive recompute
 *  5. Row keys: stable for rows that survive, shifted with their rows, unique
 *  6. Errors / touched state follow their rows when a row is removed, and never
 *     point at a row that doesn't exist
 *  7. What a submit sends equals the naive model's submittable values
 */

const SEEDS = seeds(1000, 20)
const STEPS = 60
const tick = () => new Promise((r) => setTimeout(r, 0))
const settle = async () => {
  for (let i = 0; i < 3; i++) await tick()
}

type Keys = Map<string, Array<string | number>>

function blueprintsOf(store: FormoStore): TreeBlueprint[] {
  return [...store.items.values()].filter((i): i is TreeBlueprint => i.kind === 'blueprint')
}
function keysOf(store: FormoStore): Keys {
  return new Map(blueprintsOf(store).map((b) => [b.path, store.rowsOf(b.path).map((r) => r.key)]))
}

/** `phones[2].ext[0].n` is inside row `2` of `phones`: [row, rest] */
function rowOf(path: string, blueprint: string): [number, string] | undefined {
  if (!path.startsWith(`${blueprint}[`)) return undefined
  const m = path.slice(blueprint.length).match(/^\[(\d+)\](.*)$/)
  if (!m || (m[2] !== '' && !/^[.[]/.test(m[2]))) return undefined
  return [Number(m[1]), m[2]]
}

/** What removing row `index` of `blueprint` should do to anything keyed by path (an independent implementation) */
function expectShift<T>(record: Record<string, T>, blueprint: string, index: number): Record<string, T> {
  const out: Record<string, T> = {}
  for (const [key, value] of Object.entries(record)) {
    const hit = rowOf(key, blueprint)
    if (!hit) out[key] = value
    else if (hit[0] < index) out[key] = value
    else if (hit[0] > index) out[`${blueprint}[${hit[0] - 1}]${hit[1]}`] = value
  }
  return out
}

/** Every path of the store's current shape, with containers ('' and subforms) */
function allPaths(store: FormoStore): string[] {
  return ['', ...store.items.keys()]
}

interface Step {
  label: string
  run: () => unknown
  model: (m: Record<string, any>) => Record<string, any>
  /** `removeRow` steps: what should shift */
  removed?: { blueprint: string; index: number }
  /** The step can change rows (keys: prefix-stable) */
  structural?: boolean
}

function randomStep(store: FormoStore, r: Rng): Step {
  const { root, config } = store
  const fit = (v: Record<string, any>) => fitValues(root, v, config)
  const leaves = store.leaves.filter((l) => l.node.driver !== 'button')
  const blueprints = blueprintsOf(store)
  const roll = r.next()

  if (roll < 0.34) {
    const leaf = r.pick(leaves)
    const value = randomValue(leaf.node, r)
    return {
      label: `setValue(${leaf.path}, ${JSON.stringify(value)})`,
      run: () => store.setValue(leaf.path, value),
      model: (m) => fit(setAt(deepClone(m), leaf.path, deepClone(value))),
    }
  }
  if (roll < 0.42) {
    const leaf = r.pick(leaves)
    return { label: `touch(${leaf.path})`, run: () => store.touch(leaf.path), model: (m) => m }
  }
  if (roll < 0.53) {
    const bp = r.pick(blueprints)
    const rowValues = r.chance(0.5) ? { number: r.pick(['', '9', '999']), n: '123' } : {}
    return {
      label: `addRow(${bp.path}, ${JSON.stringify(rowValues)})`,
      run: () => store.addRow(bp.path, rowValues),
      model: (m) => {
        const item = buildTree(root, m, config) && flattenTree(buildTree(root, m, config)).find((i) => i.path === bp.path)
        if (item?.kind !== 'blueprint' || (item.node.max !== undefined && item.rows.length >= item.node.max)) return m
        const copy = deepClone(m)
        const rows = getPath(copy, bp.path) ?? []
        setPath(copy, bp.path, [...rows, deepMerge(rowDefaults(item.node, item.config), deepClone(rowValues))])
        return fit(copy)
      },
      structural: true,
    }
  }
  if (roll < 0.64) {
    const withRows = blueprints.filter((b) => b.rows.length)
    const bp = withRows.length ? r.pick(withRows) : r.pick(blueprints)
    const index = r.int(Math.max(bp.rows.length, 1) + 1) - (r.chance(0.1) ? 1 : 0) // sometimes out of range
    const allowed = index >= 0 && index < bp.rows.length && bp.rows.length > (bp.node.min ?? 0)
    return {
      label: `removeRow(${bp.path}, ${index})`,
      run: () => store.removeRow(bp.path, index),
      model: (m) => {
        if (!allowed) return m
        const copy = deepClone(m)
        setPath(copy, bp.path, (getPath(copy, bp.path) as unknown[]).filter((_, i) => i !== index))
        return fit(copy)
      },
      removed: allowed ? { blueprint: bp.path, index } : undefined,
      structural: true,
    }
  }
  if (roll < 0.69) {
    const bp = r.pick(blueprints)
    const rows = Array.from({ length: r.int(5) }, () => (r.chance(0.7) ? { number: r.pick(['1', '']), type: r.pick(['home', 'fax']) } : 'junk'))
    return {
      label: `setValue(${bp.path}, ${JSON.stringify(rows)})`,
      run: () => store.setValue(bp.path, rows),
      model: (m) => fit(setAt(deepClone(m), bp.path, deepClone(rows))),
      structural: true,
    }
  }
  if (roll < 0.73) {
    const value = { city: r.pick(['', 'Oslo']), geo: r.chance(0.5) ? { lat: r.pick(['1', 'x']) } : undefined }
    return {
      label: `setValue(address, ${JSON.stringify(value)})`,
      run: () => store.setValue('address', value),
      model: (m) => fit(setAt(deepClone(m), 'address', deepClone(value))),
      structural: true,
    }
  }
  if (roll < 0.78) {
    const next: Record<string, any> = { name: r.pick(['Ann', '']) }
    if (r.chance(0.6)) next.phones = Array.from({ length: 1 + r.int(4) }, () => ({ number: r.pick(['5', '']), ext: r.chance(0.5) ? [{ n: '1' }] : [] }))
    if (r.chance(0.4)) next.locked = r.chance(0.5)
    return {
      label: `load(${JSON.stringify(next)})`,
      run: () => store.load(next),
      model: (m) => fit(deepMerge(deepClone(m), deepClone(next))),
      structural: true,
    }
  }
  if (roll < 0.82) {
    if (r.chance(0.5)) {
      return { label: 'reset()', run: () => store.reset(), model: () => deepClone(store.baseline), structural: true }
    }
    const next = { name: 'Reset', phones: [{ number: '1' }, { number: '2' }, { number: '3' }] }
    return {
      label: `reset(${JSON.stringify(next)})`,
      run: () => store.reset(next),
      model: () => fit(deepMerge(deepClone(store.baseline), deepClone(next))),
      structural: true,
    }
  }
  if (roll < 0.9) {
    const targets = leaves.filter(() => r.chance(0.15))
    const input: Record<string, unknown> = {}
    for (const t of targets) {
      // Server style for row paths (`phones.1.number`), and sometimes several messages
      const key = toSegments(t.path).join('.')
      input[key] = r.chance(0.3) ? ['Bad', 'Worse'] : `Bad ${t.path}`
    }
    if (r.chance(0.3)) input.address = { ':self': 'Bad address' }
    if (r.chance(0.2)) input[':self'] = 'Form error'
    return { label: `setErrors(${JSON.stringify(input)})`, run: () => store.setErrors(input), model: (m) => m }
  }
  if (roll < 0.96) return { label: 'validate()', run: () => store.validate(), model: (m) => m }
  return { label: 'submit()', run: () => store.submit(), model: (m) => m }
}

function setAt(obj: Record<string, any>, path: string, value: unknown) {
  setPath(obj, path, value)
  return obj
}

function naiveDirty(store: FormoStore, values: Record<string, any>): boolean {
  const tree = buildTree(store.root, values, store.config)
  const leafDirty = leavesOf(tree).some((l) => !deepEqual(getPath(values, l.path), getPath(store.baseline, l.path)))
  const rowsDirty = flattenTree(tree).some((i) => i.kind === 'blueprint' && getPath(store.baseline, i.path)?.length !== i.rows.length)
  return leafDirty || rowsDirty
}

async function runSequence(seed: number) {
  const r = rng(seed)
  let submitted: unknown
  const store = new FormoStore(kitchenSink(), { onSubmit: (v) => void (submitted = v) })
  await settle()
  let model = deepClone(store.values)
  expect(model).toEqual(fitValues(store.root, buildInitialValues(store.root, store.config), store.config))
  const log: string[] = []

  for (let step = 0; step < STEPS; step++) {
    const op = randomStep(store, r)
    log.push(op.label)
    const where = () => `seed ${seed}, step ${step}: ${op.label}\n  history: ${log.slice(-8).join(' → ')}`

    // Before: what every path shows, its value, containers' handles, the state object, row keys, errors
    const paths = allPaths(store)
    const before = new Map(paths.map((p) => [p, p === '' ? '' : describeJSON(store.snapshot(p))]))
    const valuesBefore = new Map(paths.map((p) => [p, store.getValue(p)]))
    const containersBefore = new Map(['', ...[...store.items.values()].filter((i) => i.kind === 'group').map((i) => i.path)].map((c) => [c, store.fieldsOf(c)]))
    const stateBefore = store.getState()
    const keysBefore = keysOf(store)
    const errorsBefore = store.errors
    const touchedBefore = store.touched

    const notified = new Set<string>()
    let notifiedAll = false
    const unsubscribe = [
      ...paths.map((p) => store.subscribe(p, () => notified.add(p))),
      store.subscribeAll(() => (notifiedAll = true)),
    ]
    submitted = undefined
    await op.run()
    await settle()
    unsubscribe.forEach((u) => u())
    model = op.model(model)

    // 1. Snapshot caches are never stale
    for (const p of store.items.keys()) {
      const fresh = describeFromStateJSON(store, p, true)
      expect(describeJSON(store.snapshot(p, true)), `stale snapshot of ${p} — ${where()}`).toBe(fresh)
      expect(describeJSON(store.snapshot(p, false), false), `stale frame snapshot of ${p} — ${where()}`).toBe(describeFromStateJSON(store, p, false))
      // Live handles (form.fields.*) read the current state too
      expect(describeJSON(store.handleAt(p), true), `stale live handle ${p} — ${where()}`).toBe(fresh)
    }

    // 2. No missed notification
    for (const p of paths) {
      if (p !== '' && store.items.has(p)) {
        const changed = describeJSON(store.snapshot(p)) !== before.get(p)
        if (changed) expect(notified.has(p), `${p} changed but wasn't notified — ${where()}`).toBe(true)
      }
      if (!Object.is(store.getValue(p), valuesBefore.get(p)) && (p === '' || store.items.has(p))) {
        expect(notified.has(p), `value at "${p}" changed but it wasn't notified — ${where()}`).toBe(true)
      }
    }
    for (const [c, fields] of containersBefore) {
      if ((c === '' || store.items.has(c)) && store.fieldsOf(c) !== fields) {
        expect(notified.has(c), `handles of "${c}" changed but it wasn't notified — ${where()}`).toBe(true)
      }
    }
    if (store.getState() !== stateBefore) expect(notifiedAll, `state changed, subscribeAll not notified — ${where()}`).toBe(true)

    // 3. Values equal the naive model; 4. dirty
    expect(store.values, `values — ${where()}`).toEqual(model)
    expect(store.getState().dirty, `dirty — ${where()}`).toBe(naiveDirty(store, model))

    // 5. Row keys
    const expectedKeys: Keys = new Map()
    for (const [path, keys] of keysBefore) {
      if (!op.removed) {
        expectedKeys.set(path, keys)
        continue
      }
      const { blueprint, index } = op.removed
      if (path === blueprint) expectedKeys.set(path, keys.filter((_, i) => i !== index))
      else {
        const hit = rowOf(path, blueprint)
        if (!hit || hit[0] < index) expectedKeys.set(path, keys)
        else if (hit[0] > index) expectedKeys.set(`${blueprint}[${hit[0] - 1}]${hit[1]}`, keys)
      }
    }
    for (const [path, keys] of keysOf(store)) {
      expect(new Set(keys).size, `duplicate row keys in ${path} — ${where()}`).toBe(keys.length)
      const expected = expectedKeys.get(path)
      if (!expected) continue
      const kept = Math.min(keys.length, expected.length)
      expect(keys.slice(0, kept), `row keys of ${path} — ${where()}`).toEqual(expected.slice(0, kept))
      if (!op.structural) expect(keys, `row keys of ${path} changed without a structural change — ${where()}`).toEqual(expected)
    }

    // 6. Errors / touched follow their rows, and never point at a missing row
    if (op.removed) {
      expect(store.touched, `touched after removeRow — ${where()}`).toEqual(expectShift(touchedBefore, op.removed.blueprint, op.removed.index))
      expect(store.errors, `errors after removeRow — ${where()}`).toEqual(expectShift(errorsBefore, op.removed.blueprint, op.removed.index))
    }
    for (const key of [...Object.keys(store.errors), ...Object.keys(store.allErrors), ...Object.keys(store.touched)]) {
      for (const bp of blueprintsOf(store)) {
        const hit = rowOf(key, bp.path)
        if (hit) expect(hit[0] < bp.rows.length, `"${key}" points at a row ${bp.path} doesn't have — ${where()}`).toBe(true)
      }
    }

    // Validation results equal a naive validation of the model
    if (op.label === 'validate()') {
      const tree = buildTree(store.root, model, store.config)
      const result = await validateLeaves(leavesOf(tree), model)
      await validateGroups(tree, model, result.errors, result.allErrors)
      expect(store.errors, `validate — ${where()}`).toEqual(result.errors)
    }

    // 7. What a submit sends
    if (op.label === 'submit()' && Object.keys(store.errors).length === 0) {
      expect(submitted, `submitted values — ${where()}`).toEqual(submittableValues(buildTree(store.root, model, store.config), model))
    }
  }
}

describe('store reactivity invariants (seeded random sequences)', () => {
  for (const seed of SEEDS) {
    it(`seed ${seed}: ${STEPS} steps`, async () => {
      await runSequence(seed)
    }, 60_000)
  }
})
