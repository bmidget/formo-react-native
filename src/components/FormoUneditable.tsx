import React, { memo } from 'react'
import { StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native'
import type { FormoFieldHandle } from '../types'
import { useFormoField } from '../hooks/subscriptions'
import { uiStrings } from '../core/messages'
import { displayValue } from '../core/options'
import { useFieldProp, useFormoColorScheme } from './FormoContext'
import { palette } from './palette'
import { formoTestID } from './ids'

export interface FormoUneditableProps {
  field?: FormoFieldHandle
  style?: StyleProp<TextStyle>
}

/** The value as text, formatted like the default read-only view (`—` when empty) */
export function readOnlyText(field: FormoFieldHandle): string {
  return displayValue(field.node, field.value) || uiStrings.empty
}

/**
 * The default read-only view — a field's value as text when `editable: false`:
 * option labels for selects / radios / checkboxes, Yes / No for booleans, `—` when empty.
 * Custom components can replace it with their own static `readOnly` component.
 */
function FormoUneditableView({ field: handle, style }: FormoUneditableProps) {
  const field = useFormoField(useFieldProp(handle))
  const colors = palette[useFormoColorScheme()]
  return <Text testID={formoTestID(field)} style={[styles.text, { color: colors.text }, style]}>{readOnlyText(field)}</Text>
}

const styles = StyleSheet.create({
  text: {
    fontSize: 16,
    paddingVertical: 8,
  },
})

/** Subscribes to its field: re-renders only when that field changes */
export const FormoUneditable = memo(FormoUneditableView)
