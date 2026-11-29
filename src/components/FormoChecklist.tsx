import React, { memo } from 'react'
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import type { FormoFieldHandle } from '../types'
import { accessibleLabel } from '../core/normalize'
import { useFormoField } from '../hooks/subscriptions'
import { uiStrings } from '../core/messages'
import { interpolate } from '../core/utils'
import { useFieldProp, useFormoColorScheme } from './FormoContext'
import { palette } from './palette'
import { formoTestID } from './ids'

export interface FormoChecklistProps {
  field?: FormoFieldHandle
  style?: StyleProp<ViewStyle>
}

/**
 * A field's rules as a live requirement list (`errorDisplay: 'checklist'` /
 * `checklist: true`): ✗ before each requirement until the value meets it, then ✓.
 * Unmet requirements turn red once the field failed validation (a submit).
 * Renders nothing for other fields.
 */
function FormoChecklistView({ field: handle, style }: FormoChecklistProps) {
  const field = useFormoField(useFieldProp(handle))
  const colors = palette[useFormoColorScheme()]
  if (field.errorDisplay !== 'checklist' || !field.checklist.length) return null

  const met = field.checklist.filter((item) => item.passed).length
  const summary = interpolate(uiStrings.checklistSummary, {
    field: accessibleLabel(field.node),
    met,
    total: field.checklist.length,
  })

  return (
    <View
      testID={formoTestID(field, 'checklist')}
      role="list"
      aria-label={summary}
      aria-live="polite"
      style={[styles.box, { backgroundColor: colors.subtle, borderColor: colors.subtleBorder }, style]}
    >
      {field.checklist.map((item) => {
        const color = item.passed ? colors.success : field.invalid ? colors.danger : colors.muted
        return (
          <View
            key={`${item.rule}:${item.label}`}
            role="listitem"
            aria-label={`${item.passed ? uiStrings.met : uiStrings.notMet} ${item.label}`}
            style={styles.item}
          >
            <Text aria-hidden style={[styles.mark, { color }]}>
              {item.passed ? '✓' : '✗'}
            </Text>
            <Text style={[styles.label, { color }]}>{item.label}</Text>
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  box: {
    marginTop: 6,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 6,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mark: {
    width: 14,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  label: {
    fontSize: 13,
  },
})

/** Subscribes to its field: re-renders only when that field changes */
export const FormoChecklist = memo(FormoChecklistView)
