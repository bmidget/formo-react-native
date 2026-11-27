import { useEffect, useLayoutEffect, useState } from 'react'
import type { FormoController, FormoDefinition } from '../types'
import { FormoStore, type FormoStoreOptions } from '../core/store'

export type UseFormoOptions = FormoStoreOptions

/** Layout effects where they exist (React Native, the browser); plain effects when rendering on a server */
const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

/**
 * Create a form controller. The form's state lives in a store outside React:
 * the component calling `useFormo` does NOT re-render when the form changes —
 * each field subscribes to its own path, so a keystroke re-renders that field only.
 *
 * ```tsx
 * const form = useFormo(definition, { onSubmit })
 * form.values                                    // the current values (in handlers, effects…)
 * const dirty = useFormoState(form, (s) => s.dirty) // to render form state: subscribe
 * ```
 *
 * Memoize the definition (`useMemo`, or define it outside the component): a new
 * definition object rebuilds the form (what's been typed is kept).
 */
export function useFormo(definition: FormoDefinition, options: UseFormoOptions = {}): FormoController {
  const [store] = useState(() => new FormoStore(definition, options))
  // A new definition / config / initialValues: applied now, notified after commit (no updates during render)
  store.sync(definition, options)
  useIsomorphicLayoutEffect(() => store.flush())
  return store.controller
}
