import React, { memo } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import type { FormoFieldHandle } from '../types'
import { isHidden } from '../core/normalize'
import { useFormoField } from '../hooks/subscriptions'
import { FormoBlueprint } from './FormoBlueprint'
import { FormoButton } from './FormoButton'
import { FormoCheckbox } from './FormoCheckbox'
import { FormoChecklist } from './FormoChecklist'
import { FormoCheckboxes, FormoRadios } from './FormoChoices'
import { useFormoColorScheme } from './FormoContext'
import { FormoErrors } from './FormoErrors'
import { FormoGroup } from './FormoGroup'
import { FormoInput } from './FormoInput'
import { FormoSelect } from './FormoSelect'
import { FormoSwitch } from './FormoSwitch'
import { FormoUneditable, readOnlyText } from './FormoUneditable'

export interface FormoFieldProps {
  /** A field's, subform's or blueprint's handle (`form.fields.email`, `form.fields.address`, `form.fields.phones`) */
  field: FormoFieldHandle
  /**
   * Your own markup for the whole thing (formo-vue's default slot). A blueprint's
   * handle has `rows`, `add`, `remove`, `canAdd`, `canRemove`; a subform's has `fields`
   */
  children?: (field: FormoFieldHandle) => React.ReactNode
}

const isButton = (driver: string) => driver === 'button' || driver === 'submit'

/**
 * The read-only view of a field (`editable: false`): a custom component's own
 * static `readOnly` view when it implements one, else the default FormoUneditable.
 */
export function FormoReadOnly({ field }: { field: FormoFieldHandle }) {
  const ReadOnly = field.node.component?.readOnly
  if (ReadOnly) return <ReadOnly field={field} text={readOnlyText(field)} />
  return <FormoUneditable field={field} />
}

/** The control for a field's driver (or its custom `component`), or its read-only view */
export function FormoFieldControl({ field }: { field: FormoFieldHandle }) {
  const { node } = field
  if (!field.editable) return <FormoReadOnly field={field} />
  if (node.component) {
    const Custom = node.component
    return <Custom field={field} />
  }
  switch (node.driver) {
    case 'button':
    case 'submit':
      return <FormoButton field={field} />
    case 'select':
      return <FormoSelect field={field} />
    case 'radios':
      return <FormoRadios field={field} />
    case 'checkboxes':
      return <FormoCheckboxes field={field} />
    case 'checkbox':
      return <FormoCheckbox field={field} />
    case 'switch':
      return <FormoSwitch field={field} />
    default:
      return <FormoInput field={field} />
  }
}

/**
 * A field with its default layout: label, control, help text, checklist, errors.
 * Single checkboxes carry their label next to the box; buttons have none, hidden
 * fields render nothing. Subforms render as FormoGroup, blueprints as FormoBlueprint.
 */
function FormoFieldView({ field: handle, children }: FormoFieldProps) {
  // Your own markup may show a group's values: then it re-renders with them too
  const field = useFormoField(handle, { withValue: handle.kind === 'field' || !!children })
  const dark = useFormoColorScheme() === 'dark'
  if (!field.node.render) return null
  if (children) return <>{children(field)}</>
  if (field.kind === 'group') return <FormoGroup group={handle} />
  if (field.kind === 'blueprint') return <FormoBlueprint blueprint={handle} />
  if (isHidden(field.node)) return null

  const { node } = field
  // The checkbox's label is part of the control (formo-vue's `inline` view) — unless it's shown read-only
  const inlineLabel = node.driver === 'checkbox' && field.editable && !node.component
  const showLabel = !isButton(node.driver) && !inlineLabel && !!node.label

  return (
    <View style={styles.field}>
      {showLabel ? (
        <Text style={[styles.label, dark && styles.labelDark]}>
          {node.label}
          {field.required && field.editable ? ' *' : ''}
        </Text>
      ) : null}
      <FormoFieldControl field={field} />
      {node.message ? <Text style={[styles.help, dark && styles.helpDark]}>{node.message}</Text> : null}
      {field.editable ? <FormoChecklist field={field} /> : null}
      <FormoErrors field={field} />
    </View>
  )
}

/**
 * Memoized and subscribed to its own path: a keystroke in another field never
 * re-renders it. Give it a handle (`form.fields.email`) — handles are stable objects.
 */
export const FormoField = memo(FormoFieldView)

const styles = StyleSheet.create({
  field: {
    marginBottom: 14,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 6,
    color: '#111827',
  },
  labelDark: {
    color: '#e5e7eb',
  },
  help: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
  helpDark: {
    color: '#9ca3af',
  },
})
