import React from 'react'
import { StyleSheet, Text, type TextProps } from 'react-native'
import type { FormoFieldHandle } from '../types'
import { useFieldProp, useFormoColorScheme } from './FormoContext'

export interface FormoHelpProps extends TextProps {
  field?: FormoFieldHandle
}

export function FormoHelp({ field: propField, style, children, ...rest }: FormoHelpProps) {
  const field = useFieldProp(propField)
  const dark = useFormoColorScheme() === 'dark'
  if (!field.node.message && !children) return null

  return (
    <Text style={[styles.help, dark && styles.helpDark, style]} {...rest}>
      {children ?? field.node.message}
    </Text>
  )
}

const styles = StyleSheet.create({
  help: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
  helpDark: {
    color: '#9ca3af',
  },
})
