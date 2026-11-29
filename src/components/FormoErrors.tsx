import React, { memo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import type { FormoFieldHandle } from '../types'
import { useFormoField } from '../hooks/subscriptions'
import { visibleError } from '../core/fields'
import { useFieldProp, useFormoColorScheme } from './FormoContext'
import { formoTestID } from './ids'

/**
 * A field's errors: the first failing message (default), every message
 * (`errorDisplay: 'all'`), and for checklists only what the list doesn't
 * already show (ex: required).
 */
function FormoErrorsView({ field: handle }: { field?: FormoFieldHandle }) {
  const field = useFormoField(useFieldProp(handle))
  const dark = useFormoColorScheme() === 'dark'
  if (field.errorDisplay === 'all' && field.errors.length > 1) {
    return (
      <View testID={formoTestID(field, 'error')} role="alert" style={styles.list}>
        {field.errors.map((message) => (
          <Text key={message} style={[styles.error, styles.listItem, dark && styles.errorDark]}>
            {`• ${message}`}
          </Text>
        ))}
      </View>
    )
  }
  const message = visibleError(field)
  if (!message) return null
  return (
    <Text testID={formoTestID(field, 'error')} role="alert" style={[styles.error, dark && styles.errorDark]}>
      {message}
    </Text>
  )
}

const styles = StyleSheet.create({
  list: {
    marginTop: 4,
    gap: 2,
  },
  error: {
    color: '#dc2626',
    fontSize: 13,
    marginTop: 4,
  },
  listItem: {
    marginTop: 0,
  },
  errorDark: {
    color: '#f87171',
  },
})

/** Subscribes to its field: re-renders only when that field changes */
export const FormoErrors = memo(FormoErrorsView)
