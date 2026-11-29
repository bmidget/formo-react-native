import React from 'react'
import { StyleSheet, Text, type TextProps } from 'react-native'
import type { FormoFieldHandle } from '../types'
import { useFieldProp, useFormoColorScheme } from './FormoContext'

export interface FormoLabelProps extends TextProps {
  field?: FormoFieldHandle
}

export function FormoLabel({ field: propField, style, children, ...rest }: FormoLabelProps) {
  const field = useFieldProp(propField)
  const dark = useFormoColorScheme() === 'dark'
  if (!field.node.label && !children) return null

  return (
    <Text style={[styles.label, dark && styles.labelDark, style]} {...rest}>
      {children ?? (
        <>
          {field.node.label}
          {field.required && field.editable ? ' *' : ''}
        </>
      )}
    </Text>
  )
}

const styles = StyleSheet.create({
  label: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 6,
    color: '#111827',
  },
  labelDark: {
    color: '#e5e7eb',
  },
})
