import React, { memo, useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import type { FormoFieldHandle, FormoOption } from '../types'
import { accessibleLabel } from '../core/normalize'
import { useFormoField } from '../hooks/subscriptions'
import { uiStrings } from '../core/messages'
import {
  blankLabel,
  firstEnabledOption,
  flattenOptions,
  isMultiple,
  isOptionGroup,
  isSelected,
  multiplePlaceholder,
  sameValue,
  toggleValue,
} from '../core/options'
import { ChoiceMarker } from './ChoiceMarker'
import { useFormoColorScheme } from './FormoContext'
import { palette } from './palette'
import { formoTestID } from './ids'

export interface FormoSelectProps {
  field: FormoFieldHandle
  /** Style of the trigger */
  style?: StyleProp<ViewStyle>
}

/** What the closed select shows, and whether it's placeholder text */
export function selectTriggerText(field: FormoFieldHandle): { text: string; placeholder: boolean } {
  const { node } = field
  const flat = flattenOptions(field.options)
  if (isMultiple(node)) {
    const labels = flat.filter((o) => isSelected(node, field.value, o.value)).map((o) => o.label)
    return labels.length ? { text: labels.join(', '), placeholder: false } : { text: multiplePlaceholder(node), placeholder: true }
  }
  const picked = flat.find((o) => sameValue(o.value, field.value))
  if (picked) return { text: picked.label, placeholder: false }
  const blank = blankLabel(node)
  if (blank !== null) return { text: blank, placeholder: true }
  // No blank option: like a browser <select>, the first enabled option shows as selected
  return { text: firstEnabledOption(field.options)?.label ?? '', placeholder: false }
}

/**
 * The `select` driver: a field-styled trigger that opens the options in a modal.
 *
 *  - `blank: true | 'Pick one'` — a blank first option ("Select item" by default), value `null`
 *  - no `blank` — like a browser `<select>`: the first enabled option is selected
 *  - `attr: { multiple: true }` — an array value; the list stays open and toggles options
 *    ("Select items" while nothing is selected)
 *  - option groups (`{ Group: { value: 'Label' } }`) and disabled options (`{ value, label, disabled: true }`)
 *
 * Option values keep their JavaScript type (numbers stay numbers).
 */
function FormoSelectView({ field: handle, style }: FormoSelectProps) {
  const field = useFormoField(handle)
  const scheme = useFormoColorScheme()
  const colors = palette[scheme]
  const [open, setOpen] = useState(false)
  const { node } = field
  const multiple = isMultiple(node)
  const blank = blankLabel(node)
  const locked = !field.editable || field.disabled
  const trigger = selectTriggerText(field)
  const blankSelected = field.value === null || field.value === undefined || field.value === ''

  function close() {
    setOpen(false)
    field.setBlur()
  }

  function pick(option: FormoOption | null) {
    if (multiple) {
      if (option) field.setValue(toggleValue(node, field.value, option.value, !isSelected(node, field.value, option.value)))
      return
    }
    field.setValue(option ? option.value : null)
    close()
  }

  /** Options are numbered across groups (the flattened list): test ids `…-option-{n}` */
  let optionIndex = 0
  function renderOption(option: FormoOption, key: string, groupDisabled = false) {
    const index = optionIndex++
    const checked = isSelected(node, field.value, option.value)
    const disabled = groupDisabled || !!option.disabled
    return (
      <Pressable
        key={key}
        testID={formoTestID(field, `option-${index}`)}
        role={multiple ? 'checkbox' : 'radio'}
        aria-checked={checked}
        aria-disabled={disabled || undefined}
        disabled={disabled}
        onPress={() => pick(option)}
        style={({ pressed }) => [
          styles.option,
          pressed && { backgroundColor: colors.subtle },
          checked && { backgroundColor: colors.subtle },
        ]}
      >
        {multiple ? <ChoiceMarker kind="checkbox" checked={checked} disabled={disabled} colors={colors} /> : null}
        <Text style={[styles.optionText, { color: colors.text }, disabled && styles.disabledText, checked && styles.selectedText]}>
          {option.label}
        </Text>
        {!multiple && checked ? <Text style={[styles.tick, { color: colors.text }]}>✓</Text> : null}
      </Pressable>
    )
  }

  return (
    <>
      <Pressable
        testID={formoTestID(field)}
        role="combobox"
        aria-expanded={open}
        aria-label={accessibleLabel(node)}
        aria-required={field.required || undefined}
        aria-invalid={field.invalid || undefined}
        aria-disabled={locked || undefined}
        disabled={locked}
        onPress={() => setOpen(true)}
        style={[
          styles.trigger,
          { borderColor: field.invalid ? colors.invalid : colors.border, backgroundColor: colors.surface },
          locked && styles.locked,
          style,
        ]}
      >
        <Text numberOfLines={1} style={[styles.triggerText, { color: trigger.placeholder ? colors.placeholder : colors.text }]}>
          {trigger.text}
        </Text>
        <Text style={[styles.chevron, { color: colors.muted }]}>▾</Text>
      </Pressable>

      {/*
        Always mounted, shown with `visible`: a closed React Native Modal renders nothing.
        (Mounting it already visible breaks react-native-web's Modal portal under React StrictMode)
      */}
      <Modal visible={open} transparent animationType="fade" onRequestClose={close}>
        <View style={styles.overlay}>
          <Pressable
            role="button"
            aria-label={uiStrings.close}
            onPress={close}
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.backdrop }]}
          />
          <View
            role={multiple ? 'group' : 'radiogroup'}
            aria-label={accessibleLabel(node)}
            style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.subtleBorder }]}
          >
            <View style={[styles.header, { borderBottomColor: colors.subtleBorder }]}>
              <Text style={[styles.title, { color: colors.text }]}>{node.label}</Text>
              {multiple ? (
                <Pressable role="button" onPress={close} style={styles.done}>
                  <Text style={[styles.doneText, { color: colors.text }]}>{uiStrings.done}</Text>
                </Pressable>
              ) : null}
            </View>
            <ScrollView style={styles.list}>
              {blank !== null ? (
                <Pressable
                  testID={formoTestID(field, 'option-blank')}
                  role="radio"
                  aria-checked={blankSelected}
                  onPress={() => pick(null)}
                  style={({ pressed }) => [styles.option, (pressed || blankSelected) && { backgroundColor: colors.subtle }]}
                >
                  <Text style={[styles.optionText, { color: colors.placeholder }]}>{blank}</Text>
                  {blankSelected ? <Text style={[styles.tick, { color: colors.muted }]}>✓</Text> : null}
                </Pressable>
              ) : null}
              {field.options.map((item, i) =>
                isOptionGroup(item) ? (
                  <View key={`g${i}`}>
                    <Text style={[styles.groupLabel, { color: colors.muted }, item.disabled && styles.disabledText]}>{item.label}</Text>
                    {item.options.map((o, j) => renderOption(o, `g${i}-${j}`, !!item.disabled))}
                  </View>
                ) : (
                  renderOption(item, `o${i}`)
                ),
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  )
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  triggerText: {
    flex: 1,
    fontSize: 16,
  },
  chevron: {
    fontSize: 14,
  },
  locked: {
    opacity: 0.6,
  },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  sheet: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '75%',
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
  },
  done: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  doneText: {
    fontSize: 15,
    fontWeight: '600',
  },
  list: {
    flexGrow: 0,
  },
  groupLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  optionText: {
    flex: 1,
    fontSize: 16,
  },
  selectedText: {
    fontWeight: '600',
  },
  disabledText: {
    opacity: 0.4,
  },
  tick: {
    fontSize: 16,
    fontWeight: '700',
  },
})

/** Subscribes to its field: re-renders only when that field changes */
export const FormoSelect = memo(FormoSelectView)
