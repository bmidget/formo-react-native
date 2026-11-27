import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import type { Palette } from './palette'

/** The circle (radio) or box (checkbox) in front of a choice. Internal */
export function ChoiceMarker({
  kind,
  checked,
  disabled,
  invalid,
  colors,
}: {
  kind: 'radio' | 'checkbox'
  checked: boolean
  disabled?: boolean
  invalid?: boolean
  colors: Palette
}) {
  const borderColor = invalid ? colors.invalid : checked ? colors.accent : colors.border
  if (kind === 'radio') {
    return (
      <View style={[styles.marker, styles.radio, { borderColor, backgroundColor: colors.surface }, disabled && styles.disabled]}>
        {checked ? <View style={[styles.dot, { backgroundColor: colors.accent }]} /> : null}
      </View>
    )
  }
  return (
    <View
      style={[
        styles.marker,
        styles.box,
        { borderColor, backgroundColor: checked ? colors.accent : colors.surface },
        disabled && styles.disabled,
      ]}
    >
      {checked ? <Text style={[styles.check, { color: colors.onAccent }]}>✓</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  marker: {
    width: 20,
    height: 20,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radio: {
    borderRadius: 10,
  },
  box: {
    borderRadius: 4,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  check: {
    fontSize: 13,
    lineHeight: 15,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.45,
  },
})
