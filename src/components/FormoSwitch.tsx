import React, { memo } from 'react'
import { Switch, type SwitchProps } from 'react-native'
import type { FormoFieldHandle } from '../types'
import { useFormoField } from '../hooks/subscriptions'
import { formoTestID } from './ids'

export interface FormoSwitchProps extends Omit<SwitchProps, 'value' | 'onValueChange'> {
  field: FormoFieldHandle
}

function FormoSwitchView({ field: handle, ...rest }: FormoSwitchProps) {
  const field = useFormoField(handle)
  return (
    <Switch
      testID={formoTestID(field)}
      value={Boolean(field.value)}
      onValueChange={(next) => field.setValue(next)}
      disabled={!field.editable || field.disabled}
      {...rest}
    />
  )
}

/** Subscribes to its field: re-renders only when that field changes */
export const FormoSwitch = memo(FormoSwitchView)
