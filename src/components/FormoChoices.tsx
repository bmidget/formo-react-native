import React, { memo } from 'react'
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import type { FormoFieldHandle } from '../types'
import { accessibleLabel } from '../core/normalize'
import { useFormoField } from '../hooks/subscriptions'
import { flattenOptions, isSelected, toggleValue } from '../core/options'
import { ChoiceMarker } from './ChoiceMarker'
import { useFormoColorScheme } from './FormoContext'
import { palette } from './palette'
import { formoTestID } from './ids'

export interface FormoChoicesProps {
  field: FormoFieldHandle
  /** Lay the options out in a row (default: the field's `inline` key) */
  inline?: boolean
  style?: StyleProp<ViewStyle>
}

/**
 * Radios and checkbox lists — the `radios` and `checkboxes` drivers
 * (formo-vue's FormoChoicesControl). Internal: use FormoRadios / FormoCheckboxes.
 */
function FormoChoices({ field: handle, inline, style, kind }: FormoChoicesProps & { kind: 'radio' | 'checkbox' }) {
  const field = useFormoField(handle)
  const colors = palette[useFormoColorScheme()]
  const { node } = field
  const options = flattenOptions(field.options)
  const locked = !field.editable || field.disabled
  const horizontal = inline ?? node.raw.inline === true

  function press(value: unknown, checked: boolean) {
    field.setValue(kind === 'radio' ? value : toggleValue(node, field.value, value, !checked))
    field.setBlur()
  }

  return (
    <View
      testID={formoTestID(field)}
      role={kind === 'radio' ? 'radiogroup' : 'group'}
      aria-label={accessibleLabel(node)}
      aria-required={field.required || undefined}
      aria-invalid={field.invalid || undefined}
      style={[styles.list, horizontal && styles.inline, style]}
    >
      {options.map((opt, i) => {
        const checked = isSelected(node, field.value, opt.value)
        const disabled = locked || !!opt.disabled
        return (
          <Pressable
            key={String(opt.value)}
            testID={formoTestID(field, `option-${i}`)}
            role={kind}
            aria-checked={checked}
            aria-disabled={disabled || undefined}
            disabled={disabled}
            onPress={() => press(opt.value, checked)}
            style={styles.option}
          >
            <ChoiceMarker kind={kind} checked={checked} disabled={disabled} invalid={field.invalid} colors={colors} />
            <Text style={[styles.optionText, { color: colors.text }, disabled && styles.disabledText]}>{opt.label}</Text>
          </Pressable>
        )
      })}
    </View>
  )
}

export type FormoRadiosProps = FormoChoicesProps

/** The `radios` driver: one value, `null` until an option is picked */
export const FormoRadios = memo(function FormoRadios(props: FormoRadiosProps) {
  return <FormoChoices {...props} kind="radio" />
})

export type FormoCheckboxesProps = FormoChoicesProps

/** The `checkboxes` driver: an array of the checked options' values, in the options' order */
export const FormoCheckboxes = memo(function FormoCheckboxes(props: FormoCheckboxesProps) {
  return <FormoChoices {...props} kind="checkbox" />
})

const styles = StyleSheet.create({
  list: {
    gap: 10,
  },
  inline: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 20,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 2,
  },
  optionText: {
    fontSize: 15,
  },
  disabledText: {
    opacity: 0.5,
  },
})
