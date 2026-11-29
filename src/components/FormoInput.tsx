import React, { memo } from 'react'
import { TextInput, StyleSheet, type TextInputProps } from 'react-native'
import type { FormoFieldHandle } from '../types'
import { accessibleLabel } from '../core/normalize'
import { useFormoField } from '../hooks/subscriptions'
import { useClaimField, useFieldProp, useFormoColorScheme } from './FormoContext'
import { formoTestID } from './ids'

export interface FormoInputProps extends Omit<TextInputProps, 'value' | 'onChangeText'> {
  field?: FormoFieldHandle
}

function FormoInputView({ field: handle, style, placeholderTextColor, ...rest }: FormoInputProps) {
  const resolved = useFieldProp(handle)
  useClaimField(resolved.path, !!handle)
  const field = useFormoField(resolved)
  const { node } = field
  const dark = useFormoColorScheme() === 'dark'

  return (
    <TextInput
      testID={formoTestID(field)}
      value={field.value == null ? '' : String(field.value)}
      onChangeText={(text) => field.setValue(text)}
      onBlur={() => field.setBlur()}
      editable={field.editable && !field.disabled}
      placeholder={node.placeholder}
      aria-label={accessibleLabel(node)}
      placeholderTextColor={placeholderTextColor ?? (dark ? '#6b7280' : '#9ca3af')}
      secureTextEntry={node.type === 'password'}
      keyboardType={
        node.type === 'email'
          ? 'email-address'
          : node.type === 'number'
            ? 'numeric'
            : node.type === 'tel'
              ? 'phone-pad'
              : node.type === 'url'
                ? 'url'
                : 'default'
      }
      multiline={node.driver === 'textarea'}
      style={[styles.input, dark && styles.inputDark, field.invalid && styles.invalid, style]}
      {...rest}
    />
  )
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderColor: '#d1d5db',
    backgroundColor: '#ffffff',
    color: '#111827',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
  },
  inputDark: {
    borderColor: '#374151',
    backgroundColor: '#111827',
    color: '#f9fafb',
  },
  invalid: {
    borderColor: '#ef4444',
  },
})

/** Subscribes to its field: re-renders only when that field changes */
export const FormoInput = memo(FormoInputView)
