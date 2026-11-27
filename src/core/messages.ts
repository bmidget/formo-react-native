/**
 * English texts. Placeholders: `:field` (label), `:value`, `:param1`…, `:params`, `:other`.
 *
 * Messages of the rules this port already had keep their wording; the others
 * (and the checklist requirements / UI strings) follow formo-vue's `en` locale.
 */
export const validationMessages: Record<string, string> = {
  default: ':field is invalid',
  required: ':field is required',
  not_empty: ':field is required',
  accepted: ':field must be accepted',
  email: ':field must be a valid email',
  min: ':field must be at least :param1 characters',
  max: ':field must be at most :param1 characters',
  numeric: ':field must be a number',
  integer: ':field must be a whole number',
  digits: ':field must be :param1 digits',
  min_value: ':field must be at least :param1',
  max_value: ':field must be at most :param1',
  regex: ':field does not match the required format',
  alpha_dash: ':field must contain only numbers, letters and dashes',
  one_of: ':field must be one of the available options',
  not_one_of: ':field is not an allowed value',
  confirmed: ':field must be the same as :other',
  matches: ':field must be the same as :other',
  min_items: 'Choose at least :param1 :field',
  max_items: 'Choose at most :param1 :field',
  mixed_case: ':field must contain at least one uppercase and one lowercase letter',
  letters: ':field must contain at least one letter',
  numbers: ':field must contain at least one number',
  symbols: ':field must contain at least one symbol',
}

/** How rules read in a requirements checklist (`errorDisplay: 'checklist'`) */
export const requirementMessages: Record<string, string> = {
  required: 'Required',
  email: 'A valid email address',
  min: 'At least :param1 characters',
  max: 'At most :param1 characters',
  numeric: 'A number',
  integer: 'A whole number',
  digits: 'Exactly :param1 digits',
  min_value: ':param1 or more',
  max_value: ':param1 or less',
  alpha_dash: 'Letters, numbers, dashes and underscores only',
  confirmed: 'Matches :other',
  matches: 'Matches :other',
  min_items: 'At least :param1 selected',
  max_items: 'At most :param1 selected',
  mixed_case: 'Uppercase and lowercase letters',
  letters: 'At least one letter',
  numbers: 'At least one number',
  symbols: 'At least one symbol',
  accepted: 'Accepted',
}

export interface FormoUiStrings {
  yes: string
  no: string
  /** Read-only field without a value */
  empty: string
  /** A select's blank option (`blank: true`) */
  selectItem: string
  /** A multiple select with nothing selected */
  selectItems: string
  /** Closes a multiple select's list */
  done: string
  /** The backdrop behind a select's list (closes it) */
  close: string
  /** Checklist screen-reader prefixes */
  met: string
  notMet: string
  /** Checklist accessibility label — `:field`, `:met`, `:total` */
  checklistSummary: string
  /** Blueprint "add row" button */
  add: string
  /** Blueprint "remove row" button */
  remove: string
  /** Blueprint row heading — `:label`, `:index` */
  rowLabel: string
}

export const uiStrings: FormoUiStrings = {
  yes: 'Yes',
  no: 'No',
  empty: '—',
  selectItem: 'Select item',
  selectItems: 'Select items',
  done: 'Done',
  close: 'Close',
  met: 'Met:',
  notMet: 'Not met:',
  checklistSummary: ':field: :met of :total requirements met',
  add: 'Add another',
  remove: 'Remove',
  rowLabel: ':label #:index',
}
