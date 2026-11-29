import type { ComponentType, ReactNode } from 'react'
import type { StandardSchemaLike } from './schema/spec'
import type { FormoStore } from './core/store'

/* -------------------------------------------------------------------------- */
/*  Rules                                                                      */
/* -------------------------------------------------------------------------- */

export interface RuleContext {
  /** Every value of the form */
  values: Record<string, any>
  /** Values of the group the field belongs to (`@ref` params resolve here first) */
  parentValues: Record<string, any>
  /** Dotted path of the field (`address.zip`) */
  path: string
}

/** A rule function (typed like formo-vue's: a group rule can declare its value, `(rows: Phone[]) => …`) */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type RuleFn = (value: any, params: any[], ctx: RuleContext) => boolean | string | Promise<boolean | string>

/**
 * A rule in any of formo-vue's notations:
 *  - `'required'`, `'min:3'`, `'required|min:3'`
 *  - `(value, params, ctx) => true | false | 'message'`
 *  - a tuple: `['regex', [/^[a-z]+$/]]`, `[myRule, [3]]`
 *  - an object with a per-rule message and a checklist label: `{ rule: 'regex', params: [/x/], message, label }`
 *  - VeeValidate object notation: `{ required: true, min: 3 }`
 *  - a Standard Schema (zod…)
 */
export type RuleSpec =
  | string
  | RuleFn
  | [string | RuleFn, unknown[]?]
  | { rule: string | RuleFn; params?: unknown[]; message?: string; label?: string }
  | StandardSchemaLike
  | Record<string, unknown>

/**
 * How a field shows its validation state:
 *  - `first`     the first failing rule's message (default)
 *  - `all`       every failing rule's message
 *  - `checklist` every rule as a live requirement list (✗ / ✓), e.g. password rules
 */
export type ErrorDisplay = 'first' | 'all' | 'checklist'

/** One line of a requirement checklist */
export interface ChecklistItem {
  /** Rule name (`min`, `mixed_case`…) */
  rule: string
  /** Requirement text (`At least 8 characters`) */
  label: string
  /** Whether the current value meets it */
  passed: boolean
  /** The error message this rule would produce */
  message: string
}

/**
 * Settings that cascade from `useFormo(def, { config })` / `<FormoForm config>`
 * to the form, then to each group (`config` on a form or group definition).
 */
export interface FormoConfig {
  /** Default error display for every field below (`first`, `all`, `checklist`) */
  errorDisplay?: ErrorDisplay
  /**
   * Groups nest their fields' values under their alias (`address.street`) — `false`
   * on a group makes it visual only: its fields' values stay at the parent's level.
   * Cascades like any config. Default `true`
   */
  namespaces?: boolean
  [key: string]: unknown
}

/* -------------------------------------------------------------------------- */
/*  Options                                                                    */
/* -------------------------------------------------------------------------- */

export interface FormoOption {
  value: unknown
  label: string
  disabled?: boolean
  /** Any extra data a custom component may want (icons, descriptions...) */
  [key: string]: unknown
}

export interface FormoOptionGroup {
  label: string
  options: FormoOption[]
  disabled?: boolean
}

export type FormoOptionItem = FormoOption | FormoOptionGroup

/**
 * Everything `opts` accepts (same as formo-vue):
 *
 *  - `{ run: 'Running', swim: 'Swimming' }`            value => label
 *  - `{ Exercise: { run: 'Running' }, Dates: {...} }`  option groups
 *  - `['a', 'b']`                                      the value is the label
 *  - `[{ value, label, disabled? }]`, `[[value, label]]`
 *  - `[{ label: 'Group', options: [...] }]`            option groups
 */
export type FormoOptionsInput = Record<string, unknown> | Array<string | number | FormoOptionItem | [unknown, string]>

/* -------------------------------------------------------------------------- */
/*  Definitions                                                                */
/* -------------------------------------------------------------------------- */

/** What `editable` functions receive */
export interface FormoValueContext {
  values: Record<string, any>
  parentValues: Record<string, any>
  node: FieldNode
  path: string
}

/** Props every control component gets */
export interface FormoControlProps {
  field: FormoHandle
}

/** Props of a read-only view (`editable: false`) */
export interface FormoReadOnlyProps {
  field: FormoHandle
  /** The value as text, formatted like the default read-only view (option labels, Yes / No…) */
  text: string
}

/**
 * A custom control (`component` on a field). It may implement its own read-only
 * view as a static `readOnly` component — shown when the field is `editable: false`.
 * Without one, the default read-only view (`FormoUneditable`) is used.
 *
 * ```tsx
 * function StarRating({ field }: FormoControlProps) { ... }
 * StarRating.readOnly = ({ field, text }: FormoReadOnlyProps) => <Stars value={field.value} />
 * ```
 */
export type FormoControlComponent<P = any> = ComponentType<P> & {
  readOnly?: ComponentType<FormoReadOnlyProps>
}

export interface ControlModel {
  prop?: string
  event?: string
  get?: (value: unknown) => unknown
  set?: (value: unknown) => unknown
}

export interface FormoControl {
  __formoControl: true
  component: ComponentRef
  props?: (field: FormoFieldHandle) => Record<string, unknown>
  model?: ControlModel
}

export type ComponentRef = FormoControlComponent | FormoControl | string

export type FormoSlotFn = ReactNode | ((field: FormoFieldHandle) => ReactNode)

export interface FormoFieldSlots {
  label?: FormoSlotFn
  input?: FormoSlotFn
  help?: FormoSlotFn
  checklist?: FormoSlotFn
  errors?: FormoSlotFn
}

export interface FormoFieldViewProps {
  formo: FormoFieldHandle
  slots: {
    label: ReactNode
    input: ReactNode
    help: ReactNode
    checklist: ReactNode
    errors: ReactNode
  }
}

export interface FormoViews {
  field?: ComponentType<FormoFieldViewProps>
  label?: ComponentType<{ field?: FormoFieldHandle }>
  help?: ComponentType<{ field?: FormoFieldHandle }>
  checklist?: ComponentType<{ field?: FormoFieldHandle }>
  errors?: ComponentType<{ field?: FormoFieldHandle }>
}

export interface FormoTheme {
  __formoTheme: true
  views: FormoViews
  components: Record<string, ComponentRef>
}

export interface FieldDef {
  alias?: string | number
  /** `input`, `input|email`, `textarea`, `select`, `checkbox`, `checkboxes`, `radios`, `switch`, `button`, `group`, `form` */
  driver?: string
  type?: string
  /** Initial value. `value` is accepted as an alias */
  val?: unknown
  value?: unknown
  /** The field's label — `false` / `null` hides it (formo-vue); default: the humanized alias */
  label?: string | false | null
  placeholder?: string
  /** Help text rendered under the control */
  message?: string
  required?: boolean
  /** `false` (or a function returning false) shows the value as text instead of a control */
  editable?: boolean | ((ctx: FormoValueContext) => boolean)
  disabled?: boolean
  render?: boolean
  ignore?: boolean | Record<string, unknown>
  /** `true` drops the field's value from what's submitted (and skips its validation) */
  exclude?: boolean | Record<string, unknown>
  rules?: RuleSpec | RuleSpec[]
  /** Per-rule messages for this field: `{ required: 'Tell us your name!' }` */
  errorMessages?: Record<string, string>
  error_messages?: Record<string, string>
  /** `first` (default), `all` failing messages, or a live `checklist` of every rule */
  errorDisplay?: ErrorDisplay
  /** Shortcut for `errorDisplay: 'checklist'` */
  checklist?: boolean
  /** Per-rule requirement texts for the checklist: `{ min: 'Eight characters or more' }` */
  requirements?: Record<string, string>
  opts?: FormoOptionsInput
  /** Alias of `opts` */
  options?: FormoOptionsInput
  /** Selects: an empty first option — `true` ("Select item") or the placeholder text */
  blank?: boolean | string
  /** Settings for this form / group and everything below it (`{ errorDisplay: 'all' }`) */
  config?: FormoConfig
  /**
   * Subforms: their fields — a list, or keyed by alias (formo-vue): a definition,
   * a driver name, a builder; falsy entries are skipped (`admin: isAdmin && { driver: 'checkbox' }`)
   */
  fields?: Array<FieldInput | FormoBuildable | false | null | undefined> | Record<string, FieldDef | string | FormoBuildable | false | null | undefined>
  /** Repeatable rows: this group's `fields` are the template of one row, its value an array of rows */
  blueprint?: boolean
  /** Blueprints: rows it starts with (without `val`), and can't go below */
  min?: number
  /** Blueprints: the most rows it can have */
  max?: number
  /** Blueprints: the add button's text (default "Add another") */
  addLabel?: string
  /** Blueprints: the remove buttons' text (default "Remove") */
  removeLabel?: string
  /** Blueprints: each row's heading — `:index` (from 1) and `:label` placeholders (default ":label #:index") */
  rowLabel?: string
  component?: ComponentRef
  props?: Record<string, unknown>
  model?: ControlModel
  view?: ComponentType<FormoFieldViewProps> | string
  /** Control attributes (`multiple` on a select, `type: 'submit'` on a button…) */
  attr?: Record<string, any>
  [key: string]: unknown
}

export type FieldInput = string | FieldDef | [string, string?, unknown?, FieldDef?]

export interface FieldNode {
  alias: string | number
  driver: string
  type?: string
  val?: unknown
  /** Resolved label: `''` when hidden (`label: false | null`) */
  label?: string
  placeholder?: string
  message?: string
  required: boolean
  editable: boolean | ((ctx: FormoValueContext) => boolean)
  disabled: boolean
  render: boolean
  exclude?: boolean | Record<string, unknown>
  rules: RuleSpec[]
  errorMessages: Record<string, string>
  /** Undefined: inherited from `config.errorDisplay` */
  errorDisplay?: ErrorDisplay
  requirements: Record<string, string>
  /** Options, normalized (option groups kept) */
  options: FormoOptionItem[]
  blank?: boolean | string
  config?: FormoConfig
  fields: FieldNode[]
  blueprint: boolean
  min?: number
  max?: number
  addLabel?: string
  removeLabel?: string
  rowLabel?: string
  component?: ComponentRef
  props?: Record<string, unknown>
  model?: ControlModel
  view?: ComponentType<FormoFieldViewProps> | string
  attr: Record<string, any>
  raw: FieldDef
}

/** A builder (`Formo`) — anything that produces a definition */
export interface FormoBuildable {
  toSchema(): FieldDef
}

export type FormoDefinition = FieldDef | FormoBuildable

/* -------------------------------------------------------------------------- */
/*  Runtime                                                                    */
/* -------------------------------------------------------------------------- */

export type OutcomeResult = 'success' | 'invalid' | 'rejected'
export type RejectedReason = 'validation' | 'session' | 'server' | 'handler' | 'error'

export interface FormoOutcome {
  result: OutcomeResult
  reason?: RejectedReason
  data?: unknown
  errors?: Record<string, string>
  error?: unknown
}

/** `field`, `group` (a subform) or `blueprint` (repeatable rows) */
export type FormoHandleKind = 'field' | 'group' | 'blueprint'

/**
 * A reference to a field, subform or repeatable group of a form — what
 * `<FormoField field={form.fields.email} />` renders. Groups have `fields`,
 * blueprints have `rows`, `add()`, `remove()`, `canAdd`, `canRemove` (formo-vue's handles).
 *
 * `form.fields.*` handles are live: one object per path, their getters read the
 * current state (reading them while rendering doesn't subscribe — components
 * subscribe with `useFormoField(handle)`). The `field` that controls and
 * `<FormoField>` children receive is a snapshot, re-rendered when it changes.
 */
export interface FormoHandle {
  kind: FormoHandleKind
  /** Path in the form values (`address.street`, `phones[0].number`) */
  path: string
  alias: string | number
  node: FieldNode
  /** The form it belongs to */
  form: FormoController
  /** Its value (a group: its values object, a blueprint: its array of rows) */
  value: unknown
  /** The first error message (a group's / blueprint's own error: from its `rules`) */
  error: string | undefined
  /** Every error message (several for `errorDisplay: 'all' | 'checklist'` fields) */
  errors: string[]
  invalid: boolean
  touched: boolean
  required: boolean
  /** Resolved: `false` renders the read-only view */
  editable: boolean
  disabled: boolean
  /** `first`, `all` or `checklist` — the field's own, or inherited from `config` */
  errorDisplay: ErrorDisplay
  /** Live requirement list — only filled for `checklist` fields */
  checklist: ChecklistItem[]
  /** The field's options (selects, radios, checkboxes) */
  options: FormoOptionItem[]
  setValue: (value: unknown) => void
  setBlur: () => void
  /** Subforms: their children, by alias */
  fields?: FormoFields
  /** Blueprints: one handle per row — `rows.map((row) => <View key={row.key}>…)` */
  rows?: FormoRowHandle[]
  /** Blueprints: add a row (the row's defaults, merged with `values`) — unless `max` is reached */
  add?: (values?: Record<string, unknown>) => void
  /** Blueprints: remove a row — unless `min` is reached */
  remove?: (index: number) => void
  /** Blueprints: below `max`? */
  canAdd?: boolean
  /** Blueprints: above `min`? */
  canRemove?: boolean
}

/** Children of a form / subform / row, by alias */
export type FormoFields = { readonly [alias: string]: FormoHandle }

/** A field's handle (every handle has the field members) */
export type FormoFieldHandle = FormoHandle

export interface FormoGroupHandle extends FormoHandle {
  kind: 'group'
  fields: FormoFields
}

export interface FormoBlueprintHandle extends FormoHandle {
  kind: 'blueprint'
  rows: FormoRowHandle[]
  add: (values?: Record<string, unknown>) => void
  remove: (index: number) => void
  canAdd: boolean
  canRemove: boolean
}

/** One row of a repeatable group: `form.fields.phones.rows[0].fields.number` */
export interface FormoRowHandle {
  /** Stable across adds / removes — use it as the React `key` */
  key: string | number
  index: number
  /** `phones[0]` */
  path: string
  /** The row's heading (`rowLabel`, default ":label #:index") */
  label: string
  fields: FormoFields
  /** Above the blueprint's `min`? */
  canRemove: boolean
  /** Remove this row (unless `min` is reached) */
  remove: () => void
}

/**
 * What `useFormo` returns — a stable object: reading `values`, `errors`, `dirty`…
 * always gives the current state, but doesn't re-render the component reading it.
 * To render them, subscribe: `useFormoState(form, (s) => s.dirty)`, `useFormoValue(form, 'email')`.
 */
export interface FormoController {
  /** The form's store: state, per-path subscriptions (what the hooks use) */
  store: FormoStore
  root: FieldNode
  values: Record<string, any>
  /** The first error per path (groups and blueprints included; `''` is the form's own) */
  errors: Record<string, string>
  /** Every error per path — fields with `errorDisplay: 'all' | 'checklist'` can have several */
  allErrors: Record<string, string[]>
  touched: Record<string, boolean>
  dirty: boolean
  submitting: boolean
  outcome: FormoOutcome | null
  /** Handles, nested like the form: `form.fields.address.fields.zip`, `form.fields.phones.rows[0].fields.number` */
  fields: FormoFields
  /** A handle by path (`address.zip`, `phones[0].number`), else by alias (the shallowest match) */
  field: (pathOrAlias: string) => FormoHandle | undefined
  val: (path: string, value?: unknown) => any
  load: (values: Record<string, any>) => void
  reset: (values?: Record<string, any>) => void
  /** Return a nested object containing only fields whose current value differs from the baseline */
  getDirty: () => Record<string, unknown>
  /**
   * Set errors, by path — server keys work too (`phones.0.number`), and nested
   * objects (`{ address: { zip: '…', ':self': '…' } }`)
   */
  setErrors: (errors: Record<string, unknown>) => void
  validate: () => Promise<boolean>
  submit: (handler?: (values: Record<string, any>) => unknown) => Promise<boolean>
}
