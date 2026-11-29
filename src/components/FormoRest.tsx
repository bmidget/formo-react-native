import React, { useContext, useSyncExternalStore } from 'react'
import type { FormoFieldHandle, FormoGroupHandle } from '../types'
import { useFormoFields } from '../hooks/subscriptions'
import { FormoClaimedContext, FormoInsideRestContext, useFormoContext } from './FormoContext'
import { FormoField } from './FormoField'

export interface FormoRestProps {
  /** Optional subform handle; omit to render remaining top-level fields of the enclosing form */
  group?: FormoGroupHandle
}

const noopSubscribe = () => () => {}
const zeroSnapshot = () => 0

/**
 * Renders every field in the form (or subform) that wasn't already placed manually
 * with `<FormoField>` or `<FormoInput field={...} />`.
 */
export function FormoRest({ group }: FormoRestProps) {
  const form = useFormoContext()
  const tracker = useContext(FormoClaimedContext)
  useSyncExternalStore(
    tracker?.subscribe ?? noopSubscribe,
    tracker?.getSnapshot ?? zeroSnapshot,
    tracker?.getSnapshot ?? zeroSnapshot,
  )
  const topFields = useFormoFields(form)
  const fields: Record<string, FormoFieldHandle> = group ? group.fields : topFields
  const claimed = tracker?.claimed ?? new Set<string>()

  return (
    <FormoInsideRestContext.Provider value={true}>
      {Object.values(fields).map((field) => {
        if (claimed.has(field.path)) return null
        if (field.kind === 'blueprint' && [...claimed].some((p) => p.startsWith(`${field.path}[`))) {
          return null
        }
        return <FormoField key={field.path} field={field} />
      })}
    </FormoInsideRestContext.Provider>
  )
}
