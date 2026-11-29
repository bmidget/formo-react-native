import { createContext, useContext, useEffect, useLayoutEffect } from 'react'
import type { ComponentRef, FormoController, FormoFieldHandle, FormoFieldSlots, FormoViews } from '../types'

const useIsomorphicLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

export interface FormoLayerOptions {
  components: Record<string, ComponentRef>
  views: FormoViews
  slots: Record<string, FormoFieldSlots | ((field: FormoFieldHandle) => React.ReactNode)>
}

export const FormoContext = createContext<FormoController | null>(null)
export const FormoColorSchemeContext = createContext<'light' | 'dark'>('light')
export const FormoFieldContext = createContext<FormoFieldHandle | null>(null)
export const FormoOptionsContext = createContext<FormoLayerOptions>({
  components: {},
  views: {},
  slots: {},
})
export interface FormoClaimTracker {
  claimed: Set<string>
  claim: (path: string) => () => void
  subscribe: (listener: () => void) => () => void
  getSnapshot: () => number
}

export const FormoClaimedContext = createContext<FormoClaimTracker | null>(null)
export const FormoInsideRestContext = createContext(false)

export function useFormoContext(): FormoController {
  const ctx = useContext(FormoContext)
  if (!ctx) {
    throw new Error('[formo-react-native] Component must be used inside <FormoForm> or passed a `field` prop')
  }
  return ctx
}

export function useFormoColorScheme(): 'light' | 'dark' {
  return useContext(FormoColorSchemeContext)
}

export function useFormoOptions(): FormoLayerOptions {
  return useContext(FormoOptionsContext)
}

/**
 * Resolve a `field` prop, falling back to the enclosing `<FormoField>` context.
 * Allows `<FormoInput />`, `<FormoLabel />`, `<FormoErrors />` etc. to work bare inside slots!
 */
export function useFieldProp(field?: FormoFieldHandle): FormoFieldHandle {
  const injected = useContext(FormoFieldContext)
  const resolved = field ?? injected
  if (!resolved) {
    throw new Error('[formo-react-native] Part component needs a `field` prop or must be rendered inside <FormoField>')
  }
  return resolved
}

export function useClaimField(path: string | undefined, enabled: boolean) {
  const tracker = useContext(FormoClaimedContext)
  const insideRest = useContext(FormoInsideRestContext)
  useIsomorphicLayoutEffect(() => {
    if (!tracker || !path || !enabled || insideRest) return
    return tracker.claim(path)
  }, [tracker, path, enabled, insideRest])
}
