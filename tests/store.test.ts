import { describe, expect, it, vi } from 'vitest'
import { Formo } from '../src/core/builder'
import { FormoStore } from '../src/core/store'
import { ancestorPaths, sameLeafValue, setIn } from '../src/core/utils'

const def = () =>
  Formo.form()
    .add('name')
    .add('address', Formo.form().add('street').add('zip'))
    .add('tags', 'checkboxes', { opts: ['a', 'b'] })
    .add(Formo.group('phones').add('number').padBlueprint(2))

describe('utils', () => {
  it('setIn copies only along the path', () => {
    const before = { a: { b: 1 }, c: { d: [1, 2] }, e: [{ f: 1 }, { f: 2 }] }
    const after = setIn(before, 'e[1].f', 3)
    expect(after).toEqual({ a: { b: 1 }, c: { d: [1, 2] }, e: [{ f: 1 }, { f: 3 }] })
    expect(before.e[1].f).toBe(2)
    expect(after.a).toBe(before.a)
    expect(after.c).toBe(before.c)
    expect(after.e[0]).toBe(before.e[0])
    expect(after.e).not.toBe(before.e)
  })

  it('sameLeafValue, ancestorPaths', () => {
    expect(sameLeafValue(['a'], ['a'])).toBe(true)
    expect(sameLeafValue(['a'], ['b'])).toBe(false)
    expect(sameLeafValue({}, {})).toBe(false)
    expect(ancestorPaths('a.b[2].c')).toEqual(['a.b[2]', 'a.b', 'a', ''])
    expect(ancestorPaths('a')).toEqual([''])
    expect(ancestorPaths('')).toEqual([])
  })
})

describe('FormoStore', () => {
  it('notifies the written path and the groups above it — nothing else', () => {
    const store = new FormoStore(def())
    const heard: string[] = []
    for (const path of ['name', 'address', 'address.street', 'address.zip', 'phones', 'phones[0].number', '']) {
      store.subscribe(path, () => heard.push(path))
    }
    store.setValue('address.zip', '12345')
    expect(heard.sort()).toEqual(['', 'address', 'address.zip'])
    heard.length = 0
    store.setValue('phones[1].number', '555')
    expect(heard.sort()).toEqual(['', 'phones'])
    heard.length = 0
    store.setValue('name', 'Ann')
    expect(heard.sort()).toEqual(['', 'name'])
  })

  it('writing the same value notifies nobody', () => {
    const store = new FormoStore(def())
    const all = vi.fn()
    store.subscribeAll(all)
    store.setValue('name', '')
    expect(all).not.toHaveBeenCalled()
  })

  it('snapshots are the same object until something they show changes', () => {
    const store = new FormoStore(def())
    const zip = store.snapshot('address.zip')
    store.setValue('name', 'Ann')
    expect(store.snapshot('address.zip')).toBe(zip)
    store.setValue('address.zip', '1')
    const next = store.snapshot('address.zip')
    expect(next).not.toBe(zip)
    expect(next.value).toBe('1')
    // a group's frame snapshot (no value) doesn't change when a field inside does
    const frame = store.snapshot('address', false)
    store.setValue('address.street', 'Main St')
    expect(store.snapshot('address', false)).toBe(frame)
    // array values compare by content
    const tags = store.snapshot('tags')
    store.setValue('tags', ['a'])
    const withA = store.snapshot('tags')
    expect(withA).not.toBe(tags)
    store.load({})
    expect(store.snapshot('tags')).toBe(withA)
  })

  it('handles are stable; fields / rows objects are the same while the structure is', () => {
    const store = new FormoStore(def())
    expect(store.handleAt('name')).toBe(store.handleAt('name'))
    const top = store.fieldsOf('')
    const rows = store.rowsOf('phones')
    store.setValue('name', 'x')
    store.setValue('phones[0].number', '1')
    expect(store.fieldsOf('')).toBe(top)
    expect(store.rowsOf('phones')).toBe(rows)
    store.addRow('phones')
    expect(store.fieldsOf('')).toBe(top)
    const more = store.rowsOf('phones')
    expect(more).not.toBe(rows)
    expect(more.slice(0, 2)).toEqual(rows) // existing rows keep their handles
    expect(more[0]).toBe(rows[0])
  })

  it('dirty is tracked per field, and by row count', () => {
    const store = new FormoStore(def())
    expect(store.getState().dirty).toBe(false)
    store.setValue('name', 'Ann')
    expect(store.getState().dirty).toBe(true)
    store.setValue('name', '')
    expect(store.getState().dirty).toBe(false)
    store.addRow('phones')
    expect(store.getState().dirty).toBe(true)
    store.removeRow('phones', 2)
    expect(store.getState().dirty).toBe(false)
  })

  it('getState() is one object per change', () => {
    const store = new FormoStore(def())
    const a = store.getState()
    expect(store.getState()).toBe(a)
    store.setValue('name', 'x')
    expect(store.getState()).not.toBe(a)
  })

  it('sync() applies a new definition without notifying; flush() notifies after commit', () => {
    const first = def()
    const store = new FormoStore(first)
    store.setValue('name', 'typed')
    const listener = vi.fn()
    store.subscribe('name', listener)
    expect(store.sync(first, {})).toBe(false)
    const second = def().add('email')
    expect(store.sync(second, {})).toBe(true)
    expect(listener).not.toHaveBeenCalled()
    expect(store.values).toMatchObject({ name: 'typed', email: '' })
    store.flush()
    expect(listener).toHaveBeenCalledTimes(1)
    store.flush()
    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('a new initialValues object with the same content changes nothing', () => {
    const store = new FormoStore(def(), { initialValues: { name: 'Ann' } })
    const d = store.definition
    expect(store.sync(d, { initialValues: { name: 'Ann' } })).toBe(false)
    expect(store.sync(d, { initialValues: { name: 'Bob' } })).toBe(true)
    expect(store.getState().dirty).toBe(true) // values still say Ann
  })

  it('checklists re-run for the changed field only (and for checklists reading other fields)', async () => {
    const store = new FormoStore(
      Formo.form()
        .add('password', { checklist: true, rules: 'min:8' })
        .add('confirm', { checklist: true, rules: 'confirmed:@password' })
        .add('pin', { checklist: true, rules: 'digits:4' })
        .add('other'),
    )
    await new Promise((r) => setTimeout(r, 0))
    const pin = store.checklists.pin
    const heard: string[] = []
    for (const p of ['password', 'confirm', 'pin']) store.subscribe(p, () => heard.push(p))
    store.setValue('password', 'abcdefgh')
    await new Promise((r) => setTimeout(r, 0))
    // password: value + checklist; confirm: its checklist reads @password (result unchanged: still unmet → no notification)
    expect(heard.filter((p) => p === 'pin')).toEqual([])
    expect(store.checklists.pin).toBe(pin)
    expect(store.checklists.password[0].passed).toBe(true)
    store.setValue('confirm', 'abcdefgh')
    await new Promise((r) => setTimeout(r, 0))
    expect(store.checklists.confirm[0].passed).toBe(true)
  })
})
