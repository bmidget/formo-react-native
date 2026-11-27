import React, { memo } from 'react'
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native'
import type { FormoFieldHandle } from '../types'
import { accessibleLabel } from '../core/normalize'
import { useFormoField } from '../hooks/subscriptions'
import { ChoiceMarker } from './ChoiceMarker'
import { useFormoColorScheme } from './FormoContext'
import { palette } from './palette'
import { formoTestID } from './ids'

export interface FormoCheckboxProps {
  field: FormoFieldHandle
  /** The text next to the box (default: the field's label, with the required marker). `false`: the box alone */
  label?: React.ReactNode | false
  style?: StyleProp<ViewStyle>
}

/**
 * A single boolean checkbox — the `checkbox` (and `bool`) driver. The label sits
 * next to the box and toggles it too (formo-vue's `inline` view). For an on/off
 * toggle, use the `switch` driver (FormoSwitch).
 */
function FormoCheckboxView({ field: handle, label, style }: FormoCheckboxProps) {
  const field = useFormoField(handle)
  const colors = palette[useFormoColorScheme()]
  const checked = Boolean(field.value)
  const disabled = !field.editable || field.disabled
  const text = label === undefined ? (field.node.label ? `${field.node.label}${field.required ? ' *' : ''}` : '') : label

  return (
    <Pressable
      testID={formoTestID(field)}
      role="checkbox"
      aria-checked={checked}
      aria-disabled={disabled || undefined}
      aria-required={field.required || undefined}
      aria-invalid={field.invalid || undefined}
      aria-label={accessibleLabel(field.node)}
      disabled={disabled}
      onPress={() => {
        field.setValue(!checked)
        field.setBlur()
      }}
      style={[styles.row, style]}
    >
      <ChoiceMarker kind="checkbox" checked={checked} disabled={disabled} invalid={field.invalid} colors={colors} />
      {text !== false && text !== '' ? (
        typeof text === 'string' ? <Text style={[styles.label, { color: colors.text }]}>{text}</Text> : text
      ) : null}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    alignSelf: 'flex-start',
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
  },
})

/** Subscribes to its field: re-renders only when that field changes */
export const FormoCheckbox = memo(FormoCheckboxView)
