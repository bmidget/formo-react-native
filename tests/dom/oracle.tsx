import React, { memo, useEffect, useId } from 'react'
import { View } from 'react-native'
import { expect } from 'vitest'
import {
  FormoBlueprint,
  FormoButton,
  FormoCheckbox,
  FormoCheckboxes,
  FormoChecklist,
  FormoErrors,
  FormoField,
  FormoForm,
  FormoGroup,
  FormoInput,
  FormoRadios,
  FormoSelect,
  FormoSwitch,
  FormoUneditable,
  displayValue,
  flattenOptions,
  formoTestID,
  isHidden,
  isSelected,
  selectTriggerText,
  useFormoField,
  useFormoFields,
  useFormoState,
  useFormoValue,
  visibleError,
  type FormoController,
  type FormoFields,
  type FormoHandle,
  type FormoRowHandle,
} from '../../src'
import { uiStrings } from '../../src/core/messages'
import type { TreeItem } from '../../src/core/tree'
import { describeFromStateJSON, describeJSON } from '../fixtures/describe'

/**
 * A UI oracle for reactivity: what every subscriber renders must equal a fresh
 * read of the form's state, after any change — through the public hooks and
 * through the built-in components' DOM. Independent of how notifications are
 * routed, so it keeps holding when the internals (or the formo-vue-aligned
 * interfaces) change.
 */

/* ---- Observers: one per handle, built only from the public hooks -------- */

/**
 * What each mounted observer committed, by key (`field:phones[0].number`, `value:address`…)
 * and observer instance — several instances can briefly share a path (a row moving up
 * while the removed one unmounts), so each one owns its entry.
 */
export const observed = new Map<string, Map<string, string>>()

function useRecord(key: string, value: string) {
  const instance = useId()
  // Written after commit: only what was actually rendered on screen counts (not discarded renders)
  useEffect(() => {
    let entries = observed.get(key)
    if (!entries) observed.set(key, (entries = new Map()))
    entries.set(instance, value)
    return () => {
      entries!.delete(instance)
      if (!entries!.size) observed.delete(key)
    }
  }, [key, value, instance])
}

const ObserveValue = memo(function ObserveValue({ form, path }: { form: FormoController; path: string }) {
  const value = useFormoValue(form, path)
  useRecord(`value:${path}`, JSON.stringify(value) ?? 'undefined')
  return null
})

const ObserveHandle = memo(function ObserveHandle({ handle }: { handle: FormoHandle }) {
  // The full snapshot (custom markup / controls), and for groups the frame snapshot (the built-in views)
  const full = useFormoField(handle, { withValue: true })
  useRecord(`field:${handle.path}`, describeJSON(full, true))
  return (
    <>
      <ObserveValue form={handle.form} path={handle.path} />
      {handle.kind !== 'field' ? <ObserveFrame handle={handle} /> : null}
    </>
  )
})

const ObserveFrame = memo(function ObserveFrame({ handle }: { handle: FormoHandle }) {
  const frame = useFormoField(handle)
  useRecord(`frame:${handle.path}`, describeJSON(frame, false))
  if (frame.kind === 'group') return <ObserveFields fields={frame.fields} />
  return (
    <>
      {(frame.rows ?? []).map((row) => (
        <ObserveRow key={row.key} row={row} />
      ))}
    </>
  )
})

const ObserveRow = memo(function ObserveRow({ row }: { row: FormoRowHandle }) {
  return <ObserveFields fields={row.fields} />
})

const ObserveFields = memo(function ObserveFields({ fields }: { fields: FormoFields | undefined }) {
  return (
    <>
      {Object.values(fields ?? {}).map((handle) => (
        <ObserveHandle key={String(handle.alias)} handle={handle} />
      ))}
    </>
  )
})

const ObserveState = memo(function ObserveState({ form }: { form: FormoController }) {
  const dirty = useFormoState(form, (s) => s.dirty)
  const submitting = useFormoState(form, (s) => s.submitting)
  const errors = useFormoState(form, (s) => s.errors)
  const values = useFormoState(form, (s) => s.values)
  const fields = useFormoFields(form)
  useRecord('state:dirty', String(dirty))
  useRecord('state:submitting', String(submitting))
  useRecord('state:errors', JSON.stringify(errors))
  useRecord('state:values', JSON.stringify(values))
  useRecord('fields:', Object.values(fields).map((h) => h.path).join(','))
  return (
    <>
      <ObserveValue form={form} path="" />
      <ObserveFields fields={fields} />
    </>
  )
})

/* ---- A custom layout: the controls used directly with live handles ---- */

/**
 * Picks the control for a field, but passes it the LIVE handle it was given
 * (the same object on every render): a memoized control that doesn't subscribe
 * to its own field would stay stale here — which `<FormoField>` (handing out
 * fresh snapshots) would hide.
 */
const DirectField = memo(function DirectField({ handle }: { handle: FormoHandle }) {
  const snapshot = useFormoField(handle)
  const { node } = snapshot
  if (!node.render || isHidden(node)) return null
  // Custom components get their snapshot from <FormoField> (their documented contract)
  if (node.component) return <FormoField field={handle} />
  let control: React.ReactNode
  if (!snapshot.editable) control = <FormoUneditable field={handle} />
  else if (node.driver === 'button' || node.driver === 'submit') control = <FormoButton field={handle} />
  else if (node.driver === 'select') control = <FormoSelect field={handle} />
  else if (node.driver === 'radios') control = <FormoRadios field={handle} />
  else if (node.driver === 'checkboxes') control = <FormoCheckboxes field={handle} />
  else if (node.driver === 'checkbox') control = <FormoCheckbox field={handle} />
  else if (node.driver === 'switch') control = <FormoSwitch field={handle} />
  else control = <FormoInput field={handle} />
  return (
    <>
      {control}
      {snapshot.editable ? <FormoChecklist field={handle} /> : null}
      <FormoErrors field={handle} />
    </>
  )
})

const DirectList = memo(function DirectList({ fields }: { fields: FormoFields | undefined }) {
  return (
    <>
      {Object.values(fields ?? {}).map((handle) => (
        <DirectNode key={String(handle.alias)} handle={handle} />
      ))}
    </>
  )
})

const renderDirectFields = (group: FormoHandle) => <DirectList fields={group.fields} />
const renderDirectRow = (row: FormoRowHandle) => <DirectList fields={row.fields} />

const DirectNode = memo(function DirectNode({ handle }: { handle: FormoHandle }) {
  if (handle.kind === 'group') return <FormoGroup group={handle} renderFields={renderDirectFields} />
  if (handle.kind === 'blueprint') return <FormoBlueprint blueprint={handle} renderRow={renderDirectRow} />
  return <DirectField handle={handle} />
})

const DirectSurface = memo(function DirectSurface({ form }: { form: FormoController }) {
  const fields = useFormoFields(form)
  return (
    <View testID="oracle-direct">
      <DirectList fields={fields} />
    </View>
  )
})

/** The form as the app would render it, the same form through a custom layout, and the observers */
export function OracleHarness({ form }: { form: FormoController }) {
  return (
    <>
      <FormoForm form={form} testID="oracle-form" />
      <DirectSurface form={form} />
      <ObserveState form={form} />
    </>
  )
}

/** The two rendering surfaces */
export const SURFACES = ['oracle-form', 'oracle-direct'] as const

/* ---- Checks ------------------------------------------------------------ */

const json = (v: unknown) => JSON.stringify(v) ?? 'undefined'

/** Every observer shows the current state; observers exist for exactly the current paths */
export function checkObservers(form: FormoController, where: string) {
  const { store } = form
  const expected = new Map<string, string>()
  expected.set('state:dirty', String(store.getState().dirty))
  expected.set('state:submitting', String(store.submitting))
  expected.set('state:errors', json(store.errors))
  expected.set('state:values', json(store.values))
  expected.set('fields:', (store as any).children.get('').map((i: TreeItem) => i.path).join(','))
  expected.set('value:', json(store.values))
  for (const [path, item] of store.items) {
    expected.set(`field:${path}`, describeFromStateJSON(store, path, true))
    expected.set(`value:${path}`, json(store.getValue(path)))
    if (item.kind !== 'field') expected.set(`frame:${path}`, describeFromStateJSON(store, path, false))
  }
  for (const [key, value] of expected) {
    const entries = [...(observed.get(key)?.values() ?? [])]
    expect(entries.length, `no observer mounted for ${key} — ${where}`).toBeGreaterThan(0)
    for (const entry of entries) expect(entry, `observer ${key} is stale — ${where}`).toBe(value)
  }
  const extra = [...observed.keys()].filter((k) => !expected.has(k))
  expect(extra, `observers still mounted for paths that are gone — ${where}`).toEqual([])
}

const escapeRe = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const byTestID = (root: ParentNode, id: string) => root.querySelector(`[data-testid="${CSS.escape(id)}"]`) as HTMLElement | null

/** The ids, and what they show, that the built-in components must render for the current state */
function expectedDom(form: FormoController, surface: (typeof SURFACES)[number]): Map<string, (el: HTMLElement) => void> {
  const { store } = form
  const out = new Map<string, (el: HTMLElement) => void>()
  const alias = String(store.root.alias)
  if (store.errors[''] && surface === 'oracle-form') out.set(`${alias}-form-error`, (el) => expect(el.textContent).toBe(store.errors['']))

  const visit = (items: TreeItem[]) => {
    for (const item of items) {
      const handle = store.snapshot(item.path)
      const id = formoTestID(handle)
      if (!item.node.render) continue
      if (item.kind === 'group') {
        out.set(`${id}-group`, () => {})
        if (handle.error) out.set(`${id}-error`, (el) => expect(el.textContent).toBe(handle.error))
        visit(item.children)
        continue
      }
      if (item.kind === 'blueprint') {
        out.set(`${id}-group`, (el) => {
          // rows in order
          const rendered = [...el.querySelectorAll('[data-testid$="-row"]')].filter((r) => r.parentElement === el)
          expect(rendered.map((r) => r.getAttribute('data-testid'))).toEqual(item.rows.map((row) => formoTestID({ form, path: row.path }, 'row')))
        })
        if (handle.error) out.set(`${id}-error`, (el) => expect(el.textContent).toBe(handle.error))
        if (handle.canAdd) out.set(`${id}-add`, () => {})
        for (const row of item.rows) {
          out.set(formoTestID({ form, path: row.path }, 'row'), () => {})
          if (handle.canRemove) out.set(formoTestID({ form, path: row.path }, 'remove'), () => {})
          visit(row.children)
        }
        continue
      }
      // A field
      const { node } = item
      if (isHidden(node)) continue
      if (node.driver === 'button' || node.driver === 'submit') {
        out.set(id, () => {})
        continue
      }
      const value = handle.value
      if (node.component) {
        // A custom component: its own view, its own read-only view, or the default read-only view
        const text = displayValue(node, value) || uiStrings.empty
        if (handle.editable) out.set(id, (el) => expect(el.textContent).toMatch(new RegExp(`^[a-z]+:${escapeRe(JSON.stringify(value) ?? 'undefined')}$`)))
        else if (typeof node.component === 'function' && node.component.readOnly) out.set(id, (el) => expect(el.textContent).toBe(`readonly:${text}`))
        else out.set(id, (el) => expect(el.textContent).toBe(text))
      } else if (!handle.editable) {
        out.set(id, (el) => expect(el.textContent).toBe(displayValue(node, value) || uiStrings.empty))
      } else if (node.driver === 'checkbox') {
        out.set(id, (el) => expect(el.getAttribute('aria-checked')).toBe(String(Boolean(value))))
      } else if (node.driver === 'switch') {
        out.set(id, (el) => expect((el.querySelector('input') as HTMLInputElement).checked).toBe(Boolean(value)))
      } else if (node.driver === 'radios' || node.driver === 'checkboxes') {
        out.set(id, () => {})
        flattenOptions(node.options).forEach((opt, i) => {
          out.set(`${id}-option-${i}`, (el) => expect(el.getAttribute('aria-checked')).toBe(String(isSelected(node, value, opt.value))))
        })
      } else if (node.driver === 'select') {
        out.set(id, (el) => expect(el.textContent?.replace('▾', '')).toBe(selectTriggerText(handle).text))
      } else {
        out.set(id, (el) => expect((el as HTMLInputElement).value).toBe(value == null ? '' : String(value)))
      }
      // Errors: the first, every one (`all`), or what the checklist doesn't show
      const shown =
        handle.errorDisplay === 'all' && handle.errors.length > 1 ? handle.errors.map((m) => `• ${m}`).join('') : visibleError(handle)
      if (shown) out.set(`${id}-error`, (el) => expect(el.textContent).toBe(shown))
      if (handle.editable && handle.errorDisplay === 'checklist' && handle.checklist.length) {
        out.set(`${id}-checklist`, (el) =>
          expect([...el.querySelectorAll('[role="listitem"]')].map((li) => li.getAttribute('aria-label'))).toEqual(
            handle.checklist.map((i) => `${i.passed ? uiStrings.met : uiStrings.notMet} ${i.label}`),
          ),
        )
      }
    }
  }
  visit(store.tree)
  return out
}

/**
 * The DOM shows exactly the current state — on both surfaces: every expected
 * element, showing the right thing, and nothing else
 */
export function checkDom(form: FormoController, where: string) {
  for (const surface of SURFACES) checkSurface(form, surface, `${where} [${surface}]`)
}

function checkSurface(form: FormoController, surface: (typeof SURFACES)[number], where: string) {
  const container = byTestID(document, surface)!
  const expected = expectedDom(form, surface)
  for (const [id, check] of expected) {
    const el = byTestID(container, id)
    expect(el, `missing ${id} — ${where}`).not.toBeNull()
    try {
      check(el!)
    } catch (e) {
      throw new Error(`${id} shows stale state — ${where}\n${(e as Error).message}`)
    }
  }
  const rendered = [...container.querySelectorAll('[data-testid]')].map((el) => el.getAttribute('data-testid')!)
  const unexpected = rendered.filter((id) => !expected.has(id))
  expect(unexpected, `elements for state that's gone (or unexpected) — ${where}`).toEqual([])
}

/** Row DOM nodes by surface and row key (to check that surviving rows keep their elements) */
export function rowElements(form: FormoController): Map<string, Element> {
  const out = new Map<string, Element>()
  for (const surface of SURFACES) {
    const container = byTestID(document, surface)!
    for (const item of form.store.items.values()) {
      if (item.kind !== 'blueprint') continue
      for (const row of form.store.rowsOf(item.path)) {
        const el = byTestID(container, formoTestID({ form, path: row.path }, 'row'))
        // Row keys are unique across the whole form (one counter per store)
        if (el) out.set(`${surface}#${row.key}`, el)
      }
    }
  }
  return out
}

/** Both checks: every observer, every rendered control on both surfaces */
export function checkAll(form: FormoController, where: string) {
  checkObservers(form, where)
  checkDom(form, where)
}
