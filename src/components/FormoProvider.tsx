import React, { useMemo } from 'react'
import type { ComponentRef, FormoFieldHandle, FormoFieldSlots, FormoViews } from '../types'
import { FormoOptionsContext, useFormoOptions } from './FormoContext'

export interface FormoProviderProps {
  components?: Record<string, ComponentRef>
  views?: FormoViews
  slots?: Record<string, FormoFieldSlots | ((field: FormoFieldHandle) => React.ReactNode)>
  children: React.ReactNode
}

/**
 * App-wide Formo configuration (the React Native equivalent of `createFormo()`).
 * Register custom controls (`defineControl()`), driver overrides, and view components once.
 */
export function FormoProvider({ components, views, slots, children }: FormoProviderProps) {
  const parent = useFormoOptions()
  const merged = useMemo(
    () => ({
      components: { ...parent.components, ...components },
      views: { ...parent.views, ...views },
      slots: { ...parent.slots, ...slots },
    }),
    [parent, components, views, slots],
  )
  return <FormoOptionsContext.Provider value={merged}>{children}</FormoOptionsContext.Provider>
}
