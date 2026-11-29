import React, { memo } from 'react'
import { StyleSheet, View } from 'react-native'
import type {
  ComponentRef,
  FormoControl,
  FormoControlComponent,
  FormoFieldHandle,
  FormoFieldSlots,
  FormoFieldViewProps,
  FormoSlotFn,
} from '../types'
import { isControl } from '../core/controls'
import { isHidden } from '../core/normalize'
import { useFormoField } from '../hooks/subscriptions'
import { FormoBlueprint } from './FormoBlueprint'
import { FormoButton } from './FormoButton'
import { FormoCheckbox } from './FormoCheckbox'
import { FormoChecklist } from './FormoChecklist'
import { FormoCheckboxes, FormoRadios } from './FormoChoices'
import { FormoFieldContext, useClaimField, useFieldProp, useFormoOptions } from './FormoContext'
import { FormoErrors } from './FormoErrors'
import { FormoGroup } from './FormoGroup'
import { FormoHelp } from './FormoHelp'
import { FormoInput } from './FormoInput'
import { FormoLabel } from './FormoLabel'
import { FormoSelect } from './FormoSelect'
import { FormoSwitch } from './FormoSwitch'
import { FormoUneditable, readOnlyText } from './FormoUneditable'

export interface FormoFieldProps {
  /** A field's, subform's or blueprint's handle (`form.fields.email`, `form.fields.address`, `form.fields.phones`) */
  field: FormoFieldHandle
  /** Replace or wrap individual regions (`label`, `input`, `help`, `checklist`, `errors`) while keeping the field view */
  slots?: FormoFieldSlots
  /** Replace the field's view component for this render */
  view?: React.ComponentType<FormoFieldViewProps>
  /**
   * Your own markup for the whole thing (formo-vue's default slot). A blueprint's
   * handle has `rows`, `add`, `remove`, `canAdd`, `canRemove`; a subform's has `fields`
   */
  children?: (field: FormoFieldHandle) => React.ReactNode
}

const isButton = (driver: string) => driver === 'button' || driver === 'submit'

function resolveRef(
  ref: ComponentRef | undefined,
  components: Record<string, ComponentRef>,
): FormoControlComponent | FormoControl | undefined {
  if (!ref) return undefined
  if (typeof ref === 'string') return resolveRef(components[ref], components)
  if (isControl(ref)) {
    const inner = typeof ref.component === 'string' ? resolveRef(ref.component, components) : ref.component
    if (!inner || isControl(inner)) return inner
    return { ...ref, component: inner }
  }
  return ref
}

function renderSlot(slot: FormoSlotFn | undefined, field: FormoFieldHandle, fallback: React.ReactNode): React.ReactNode {
  if (slot === undefined) return fallback
  return typeof slot === 'function' ? slot(field) : slot
}

/**
 * The read-only view of a field (`editable: false`): a custom component's own
 * static `readOnly` view when it implements one, else the default FormoUneditable.
 */
export function FormoReadOnly({ field: propField }: { field?: FormoFieldHandle }) {
  const field = useFieldProp(propField)
  const options = useFormoOptions()
  const resolved = resolveRef(field.node.component, options.components)
  const comp = isControl(resolved) ? (typeof resolved.component === 'function' ? (resolved.component as FormoControlComponent) : undefined) : resolved
  const ReadOnly = comp?.readOnly
  if (ReadOnly) return <ReadOnly field={field} text={readOnlyText(field)} />
  return <FormoUneditable field={field} />
}

/** The control for a field's driver (or its custom `component`), or its read-only view */
export function FormoFieldControl({ field: propField }: { field?: FormoFieldHandle }) {
  const field = useFieldProp(propField)
  const { node } = field
  const options = useFormoOptions()
  if (!field.editable) return <FormoReadOnly field={field} />

  const ref =
    node.component ??
    (node.type ? options.components[`${node.driver}|${node.type}`] : undefined) ??
    options.components[node.driver]

  const resolved = resolveRef(ref, options.components)

  if (resolved) {
    if (isControl(resolved)) {
      const Comp = resolved.component as FormoControlComponent
      const propName = resolved.model?.prop ?? 'value'
      const eventName = resolved.model?.event ?? 'onChange'
      const modelVal = resolved.model?.get ? resolved.model.get(field.value) : field.value
      const dynamicProps = resolved.props ? resolved.props(field) : {}
      const extraProps = {
        field,
        ...dynamicProps,
        ...(node.props ?? {}),
        [propName]: modelVal,
        [eventName]: (next: unknown) => {
          field.setValue(resolved.model?.set ? resolved.model.set(next) : next)
        },
        onBlur: field.setBlur,
      }
      return <Comp {...extraProps} />
    }

    const Custom = resolved as FormoControlComponent
    return (
      <Custom
        field={field}
        value={field.value}
        onChange={(next: unknown) => field.setValue(next)}
        onBlur={field.setBlur}
        editable={field.editable}
        disabled={field.disabled}
        invalid={field.invalid}
        {...(node.props ?? {})}
      />
    )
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
 * Supports `children` (full custom markup), `slots` (region overrides), and custom `view`s.
 */
function FormoFieldView({ field: handle, slots: propSlots, view: propView, children }: FormoFieldProps) {
  useClaimField(handle.path, true)
  const options = useFormoOptions()
  const formSlot = options.slots[handle.path]
  const formDefaultSlot = typeof formSlot === 'function' ? formSlot : undefined
  const formRegionSlots = formSlot && typeof formSlot === 'object' ? formSlot : undefined

  const activeDefaultSlot = children ?? formDefaultSlot
  const field = useFormoField(handle, { withValue: handle.kind === 'field' || !!activeDefaultSlot })

  if (!field.node.render) return null
  if (activeDefaultSlot) {
    return <FormoFieldContext.Provider value={field}>{activeDefaultSlot(field)}</FormoFieldContext.Provider>
  }
  if (field.kind === 'group') return <FormoGroup group={handle} />
  if (field.kind === 'blueprint') return <FormoBlueprint blueprint={handle} />
  if (isHidden(field.node)) return null

  const { node } = field
  const inlineLabel = node.driver === 'checkbox' && field.editable && !node.component
  const showLabel = !isButton(node.driver) && !inlineLabel && !!node.label

  const mergedSlots: FormoFieldSlots = {
    ...formRegionSlots,
    ...propSlots,
    ...(options.slots[`${handle.path}.label`] ? { label: options.slots[`${handle.path}.label`] as FormoSlotFn } : {}),
    ...(options.slots[`${handle.path}.input`] ? { input: options.slots[`${handle.path}.input`] as FormoSlotFn } : {}),
    ...(options.slots[`${handle.path}.help`] ? { help: options.slots[`${handle.path}.help`] as FormoSlotFn } : {}),
    ...(options.slots[`${handle.path}.checklist`] ? { checklist: options.slots[`${handle.path}.checklist`] as FormoSlotFn } : {}),
    ...(options.slots[`${handle.path}.errors`] ? { errors: options.slots[`${handle.path}.errors`] as FormoSlotFn } : {}),
  }

  const LabelComp = options.views.label ?? FormoLabel
  const HelpComp = options.views.help ?? FormoHelp
  const ChecklistComp = options.views.checklist ?? FormoChecklist
  const ErrorsComp = options.views.errors ?? FormoErrors

  const rendered = {
    label: renderSlot(mergedSlots.label, field, showLabel ? <LabelComp field={field} /> : null),
    input: renderSlot(mergedSlots.input, field, <FormoFieldControl field={field} />),
    help: renderSlot(mergedSlots.help, field, node.message ? <HelpComp field={field} /> : null),
    checklist: renderSlot(mergedSlots.checklist, field, field.editable ? <ChecklistComp field={field} /> : null),
    errors: renderSlot(mergedSlots.errors, field, <ErrorsComp field={field} />),
  }

  const FieldView = propView ?? (typeof node.view === 'function' ? node.view : undefined) ?? options.views.field

  return (
    <FormoFieldContext.Provider value={field}>
      {FieldView ? (
        <FieldView formo={field} slots={rendered} />
      ) : (
        <View style={styles.field}>
          {rendered.label}
          {rendered.input}
          {rendered.help}
          {rendered.checklist}
          {rendered.errors}
        </View>
      )}
    </FormoFieldContext.Provider>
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
})
