import { useCallback, useRef, useSyncExternalStore } from 'react'
import type { FormoController, FormoFields, FormoHandle } from '../types'
import type { FormoState } from '../core/store'

/**
 * Subscribe to form-wide state with a selector — the component re-renders only
 * when the selected value changes (`isEqual`, default `Object.is`):
 *
 * ```tsx
 * const dirty = useFormoState(form, (s) => s.dirty)
 * const submitting = useFormoState(form, (s) => s.submitting)
 * const errorCount = useFormoState(form, (s) => Object.keys(s.errors).length)
 * ```
 *
 * Selecting `s.values` (or `(s) => s`) re-renders on every change — fine for a
 * debug panel, not for a screen: select what you show.
 */
export function useFormoState<T>(form: FormoController, selector: (state: FormoState) => T, isEqual: (a: T, b: T) => boolean = Object.is): T {
  const { store } = form
  const cache = useRef<{ state?: FormoState; selector?: (state: FormoState) => T; value?: T; has: boolean }>({ has: false })
  const getSnapshot = () => {
    const state = store.getState()
    const c = cache.current
    if (c.has && c.state === state && c.selector === selector) return c.value as T
    const next = selector(state)
    c.state = state
    c.selector = selector
    if (c.has && isEqual(c.value as T, next)) return c.value as T
    c.value = next
    c.has = true
    return next
  }
  return useSyncExternalStore(store.subscribeAll, getSnapshot, getSnapshot)
}

/**
 * Subscribe to one value by path (`'email'`, `'address'`, `'phones[0].number'`) —
 * re-renders when that value changes (groups: when anything inside changes).
 */
export function useFormoValue<T = unknown>(form: FormoController, path: string): T {
  const { store } = form
  const subscribe = useCallback((listener: () => void) => store.subscribe(path, listener), [store, path])
  const getSnapshot = () => store.getValue(path) as T
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

export interface UseFormoFieldOptions {
  /**
   * Include the value (default: fields yes, subforms / blueprints no — a group's
   * values object changes with every keystroke inside it, and its frame doesn't show it)
   */
  withValue?: boolean
}

/**
 * A handle's current state, re-rendering only when something it shows changes:
 * its value, error(s), touched state, `editable`, checklist — for subforms their
 * fields, for blueprints their rows / `canAdd` / `canRemove`. Accepts a live
 * handle (`form.fields.email`) or a snapshot; returns a snapshot (a plain object,
 * the same one while nothing changed). Every built-in component renders through it.
 */
export function useFormoField(handle: FormoHandle, { withValue }: UseFormoFieldOptions = {}): FormoHandle {
  const { store } = handle.form
  const { path } = handle
  const include = withValue ?? handle.kind === 'field'
  const subscribe = useCallback((listener: () => void) => store.subscribe(path, listener), [store, path])
  const getSnapshot = () => store.snapshot(path, include)
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

/** The handles of the form's top level (`''`) or of a subform / row — re-renders when they change (structure only) */
export function useFormoFields(form: FormoController, containerPath = ''): FormoFields {
  const { store } = form
  const subscribe = useCallback((listener: () => void) => store.subscribe(containerPath, listener), [store, containerPath])
  const getSnapshot = () => store.fieldsOf(containerPath)
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
