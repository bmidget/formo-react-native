import React, { memo } from 'react'
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import type { FormoHandle, FormoRowHandle } from '../types'
import { useFormoField } from '../hooks/subscriptions'
import { uiStrings } from '../core/messages'
import { useFormoColorScheme } from './FormoContext'
import { FormoFieldList } from './FormoGroup'
import { palette, type Palette } from './palette'
import { formoTestID } from './ids'

export interface FormoBlueprintProps {
  /** A blueprint's handle (`form.fields.phones`) */
  blueprint: FormoHandle
  /**
   * Your layout of each row, inside the row's frame (heading and remove button kept) —
   * formo-vue's `#row` slot. Default: the row's fields in order
   */
  renderRow?: (row: FormoRowHandle) => React.ReactNode
  style?: StyleProp<ViewStyle>
}

/**
 * The `blueprint` view — repeatable rows: title, help text, the list's own error
 * (from its `rules`), one frame per row (heading, remove button, its fields), and
 * the add button. `min` / `max` hide the remove / add buttons at the limits.
 */
function FormoBlueprintView({ blueprint: handle, renderRow, style }: FormoBlueprintProps) {
  // Its rows, canAdd / canRemove, error — not its values: typing in a row doesn't re-render the list
  const blueprint = useFormoField(handle)
  const colors = palette[useFormoColorScheme()]
  const { node } = blueprint
  const label = node.label || undefined
  const addText = node.addLabel ?? uiStrings.add
  const removeText = node.removeLabel ?? uiStrings.remove

  return (
    <View testID={formoTestID(blueprint, 'group')} role="group" aria-label={label} style={[styles.blueprint, style]}>
      {label ? <Text style={[styles.title, { color: colors.text }]}>{label}</Text> : null}
      {node.message ? <Text style={[styles.help, { color: colors.muted }]}>{node.message}</Text> : null}
      {blueprint.error ? (
        <Text testID={formoTestID(blueprint, 'error')} role="alert" style={[styles.error, { color: colors.danger }]}>
          {blueprint.error}
        </Text>
      ) : null}

      {(blueprint.rows ?? []).map((row) => (
        <BlueprintRow key={row.key} row={row} form={blueprint.form} removeText={removeText} colors={colors} renderRow={renderRow} />
      ))}

      {blueprint.canAdd ? (
        <Pressable
          testID={formoTestID(blueprint, 'add')}
          role="button"
          onPress={() => blueprint.add?.()}
          style={({ pressed }) => [styles.add, { borderColor: colors.border }, pressed && { backgroundColor: colors.subtle }]}
        >
          <Text style={[styles.addText, { color: colors.text }]}>{`+ ${addText}`}</Text>
        </Pressable>
      ) : null}
    </View>
  )
}

/** One row: its heading, remove button and fields. Row handles stay the same objects while nothing about the row changes */
const BlueprintRow = memo(function BlueprintRow({
  row,
  form,
  removeText,
  colors,
  renderRow,
}: {
  row: FormoRowHandle
  form: FormoHandle['form']
  removeText: string
  colors: Palette
  renderRow?: (row: FormoRowHandle) => React.ReactNode
}) {
  return (
    <View
      testID={formoTestID({ form, path: row.path }, 'row')}
      style={[styles.row, { borderColor: colors.subtleBorder, backgroundColor: colors.subtle }]}
    >
      <View style={styles.rowHeader}>
        <Text style={[styles.rowLabel, { color: colors.muted }]}>{row.label}</Text>
        {row.canRemove ? (
          <Pressable
            testID={formoTestID({ form, path: row.path }, 'remove')}
            role="button"
            aria-label={`${removeText} ${row.label}`}
            onPress={row.remove}
            style={styles.remove}
          >
            <Text style={[styles.removeText, { color: colors.danger }]}>{removeText}</Text>
          </Pressable>
        ) : null}
      </View>
      {renderRow ? renderRow(row) : <FormoFieldList fields={row.fields} />}
    </View>
  )
})

/**
 * Memoized and subscribed to its blueprint: re-renders when rows are added /
 * removed or its error changes — each row's fields render on their own.
 */
export const FormoBlueprint = memo(FormoBlueprintView)

const styles = StyleSheet.create({
  blueprint: {
    marginBottom: 14,
    gap: 10,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
  },
  help: {
    fontSize: 12,
    marginTop: -6,
  },
  error: {
    fontSize: 13,
  },
  row: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 0,
  },
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  rowLabel: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  remove: {
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  removeText: {
    fontSize: 13,
    fontWeight: '500',
  },
  add: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  addText: {
    fontSize: 14,
    fontWeight: '500',
  },
})
