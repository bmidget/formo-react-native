/**
 * Compile-time contract of the public types (checked by `tsc --noEmit`, not run):
 * formo-vue syntax must keep type-checking, and misuse must keep failing
 * (`@ts-expect-error` fails the build when the line stops being an error).
 */
import {
  Formo,
  useFormo,
  useFormoField,
  useFormoFields,
  useFormoState,
  useFormoValue,
  type ChecklistItem,
  type FieldDef,
  type FormoBlueprintHandle,
  type FormoControlComponent,
  type FormoControlProps,
  type FormoController,
  type FormoFields,
  type FormoHandle,
  type FormoReadOnlyProps,
  type FormoRowHandle,
  type FormoState,
  type FormoValueContext,
} from '../src'

const is = <T>(value: T): T => value

/* ---- Definitions: formo-vue syntax ------------------------------------- */

const isAdmin = false as boolean
const definition: FieldDef = {
  alias: 'user',
  config: { errorDisplay: 'checklist', namespaces: true },
  fields: {
    email: { driver: 'email', required: true, rules: 'required|email', errorMessages: { required: 'Tell us' } },
    bio: 'textarea',
    admin: isAdmin && { driver: 'checkbox' },
    nothing: null,
    hidden_label: { label: false },
    address: Formo.form().add('street'),
    tags: { driver: 'select', opts: ['a', 'b'], blank: 'Pick', attr: { multiple: true } },
    plan: { driver: 'radios', opts: [[1, 'Free'], { value: 2, label: 'Pro', disabled: true }] },
    code: { checklist: true, requirements: { min: 'Four+' }, rules: ['min:4', { rule: 'regex', params: [/x/], label: 'Has an x' }, ['max', [9]]] },
    locked: { editable: ({ values, parentValues, path }: FormoValueContext) => !values.locked && !!parentValues && !!path },
    phones: { blueprint: true, min: 1, max: 4, addLabel: 'Add', removeLabel: 'Delete', rowLabel: 'Phone :index', fields: { number: 'tel' } },
  },
}
Formo.form({ alias: 'x' })
  .add('a')
  .add('b', 'textarea', 'text')
  .add('c', 'input|email', { required: true })
  .add('d', 'checkboxes', ['run'], { opts: { run: 'Running' } })
  .add('e', Formo.group().add('f'))
  .add(Formo.group('rows', { rules: [(rows: Array<{ n: string }>) => rows.length > 0 || 'At least one'] }).add('n').padBlueprint(2))
  .addGroup('g', 'select', { a: 'A' }, 'a', { blank: true })

// A custom control with its own read-only view
const Stars: FormoControlComponent<FormoControlProps> = Object.assign(({ field }: FormoControlProps) => (field.value ? null : null), {
  readOnly: ({ field, text }: FormoReadOnlyProps) => (field.path && text ? null : null),
})
is<FieldDef>({ component: Stars })

/* ---- The controller and handles ---------------------------------------- */

declare const form: FormoController
is<Record<string, any>>(form.values)
is<boolean>(form.dirty)
is<FormoFields>(form.fields)
is<FormoHandle | undefined>(form.field('phones.0.number'))
is<Promise<boolean>>(form.validate())
is<Promise<boolean>>(form.submit())
form.setErrors({ 'phones.0.number': ['Taken'], address: { ':self': 'Bad' } })
form.val('email', 'a@b.co')

// Handles: one type, group and blueprint members optional — usable anywhere a field handle is
const email: FormoHandle = form.fields.email
email.setValue('x')
is<string | undefined>(email.error)
is<ChecklistItem[]>(email.checklist)
const rows: FormoRowHandle[] | undefined = form.fields.phones.rows
rows?.[0].fields.number.setValue('555')
rows?.[0].remove()
form.fields.phones.add?.({ number: '1' })
const blueprint = form.fields.phones as FormoBlueprintHandle
blueprint.add()
is<boolean>(blueprint.canAdd)

/* ---- Hooks -------------------------------------------------------------- */

export function Component() {
  const controller = useFormo(definition, { initialValues: { email: 'a' }, config: { errorDisplay: 'all' }, onSubmit: (values) => values })
  const dirty = useFormoState(controller, (s: FormoState) => s.dirty)
  is<boolean>(dirty)
  const count = useFormoState(controller, (s) => Object.keys(s.errors).length)
  is<number>(count)
  const name = useFormoValue<string>(controller, 'name')
  is<string>(name)
  const snapshot = useFormoField(controller.fields.email, { withValue: true })
  is<FormoHandle>(snapshot)
  is<FormoFields>(useFormoFields(controller))
  return null
}

/* ---- Misuse stays an error ---------------------------------------------- */

// @ts-expect-error — errorDisplay is first | all | checklist
is<FieldDef>({ errorDisplay: 'some' })
// @ts-expect-error — blank is a boolean or a text
is<FieldDef>({ blank: 1 })
// @ts-expect-error — a label is a text, or false / null to hide it
is<FieldDef>({ label: 1 })
// @ts-expect-error — useFormoState needs a selector
useFormoState(form)
