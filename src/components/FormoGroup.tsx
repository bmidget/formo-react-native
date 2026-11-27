import React, { memo } from 'react'
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import type { FormoFields, FormoHandle } from '../types'
import { useFormoField } from '../hooks/subscriptions'
import { useFormoColorScheme } from './FormoContext'
import { FormoField } from './FormoField'
import { palette } from './palette'
import { formoTestID } from './ids'

/**
 * Every handle of a `fields` object, each with its default rendering (fields,
 * subforms, blueprints). Memoized: `fields` objects stay the same while the
 * structure does, so typing never re-renders a list.
 */
export const FormoFieldList = memo(function FormoFieldList({ fields }: { fields: FormoFields | undefined }) {
  return (
    <>
      {Object.values(fields ?? {}).map((handle) => (
        <FormoField key={String(handle.alias)} field={handle} />
      ))}
    </>
  )
})

export interface FormoGroupProps {
  /** A subform's handle (`form.fields.address`) */
  group: FormoHandle
  /**
   * Your layout of its fields, inside the group's frame (title, help and error kept) —
   * formo-vue's `#fields` slot. Default: every field in order
   */
  renderFields?: (group: FormoHandle) => React.ReactNode
  style?: StyleProp<ViewStyle>
}

/**
 * The `group` view — a subform: its title, help text, its own error (from its
 * `rules`), then its fields. Subforms nest (a group in a group, a blueprint in a group…).
 */
function FormoGroupView({ group: handle, renderFields, style }: FormoGroupProps) {
  // Its title, help, error and fields — not its values: typing inside doesn't re-render the frame
  const group = useFormoField(handle)
  const colors = palette[useFormoColorScheme()]
  const { node } = group
  const label = node.label || undefined
  return (
    <View
      testID={formoTestID(group, 'group')}
      role="group"
      aria-label={label}
      style={[styles.group, { borderColor: group.error ? colors.invalid : colors.subtleBorder }, style]}
    >
      {label ? <Text style={[styles.title, { color: colors.text }]}>{label}</Text> : null}
      {node.message ? <Text style={[styles.help, { color: colors.muted }]}>{node.message}</Text> : null}
      {group.error ? (
        <Text testID={formoTestID(group, 'error')} role="alert" style={[styles.error, { color: colors.danger }]}>
          {group.error}
        </Text>
      ) : null}
      <View>{renderFields ? renderFields(group) : <FormoFieldList fields={group.fields} />}</View>
    </View>
  )
}

export const FormoGroup = memo(FormoGroupView)

const styles = StyleSheet.create({
  group: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 0,
    marginBottom: 14,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 10,
  },
  help: {
    fontSize: 12,
    marginTop: -6,
    marginBottom: 10,
  },
  error: {
    fontSize: 13,
    marginBottom: 10,
  },
})
