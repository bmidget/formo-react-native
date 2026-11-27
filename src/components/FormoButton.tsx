import React, { memo } from 'react'
import { Pressable, Text, StyleSheet } from 'react-native'
import type { FormoFieldHandle } from '../types'
import { accessibleLabel } from '../core/normalize'
import { useFormoState } from '../hooks/subscriptions'
import { useFormoColorScheme } from './FormoContext'
import { formoTestID } from './ids'

export interface FormoButtonProps {
  field: FormoFieldHandle
  onPress?: () => void
}

function FormoButtonView({ field, onPress }: FormoButtonProps) {
  const { form } = field
  // Only `submitting` re-renders it — not the form's values
  const submitting = useFormoState(form, (s) => s.submitting)
  const dark = useFormoColorScheme() === 'dark'
  const isSubmit = field.node.attr?.type === 'submit' || field.node.driver === 'submit'

  return (
    <Pressable
      testID={formoTestID(field)}
      role="button"
      aria-disabled={field.disabled || submitting || undefined}
      onPress={() => {
        if (onPress) onPress()
        else if (isSubmit) void form.submit()
      }}
      disabled={field.disabled || submitting}
      style={({ pressed }) => [
        styles.button,
        dark && styles.buttonDark,
        (pressed || submitting) && styles.pressed,
      ]}
    >
      <Text style={[styles.label, dark && styles.labelDark]}>{accessibleLabel(field.node)}</Text>
    </Pressable>
  )
}

/** A button / submit field — re-renders only when the form starts or stops submitting */
export const FormoButton = memo(FormoButtonView)

const styles = StyleSheet.create({
  button: {
    backgroundColor: '#111827',
    borderRadius: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  buttonDark: {
    backgroundColor: '#f9fafb',
  },
  pressed: {
    opacity: 0.75,
  },
  label: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  labelDark: {
    color: '#111827',
  },
})
