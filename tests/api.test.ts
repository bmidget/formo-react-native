import { describe, expect, it } from 'vitest'
import * as lib from '../src'
import * as schema from '../src/schema'
import { FormoStore } from '../src/core/store'
import { kitchenSink } from './fixtures/kitchenSink'

/**
 * The public API, pinned. A change here is a change for apps (and for parity
 * with formo-vue): it should be deliberate — update these lists in the same
 * change, and mention it in the changelog.
 */

const sorted = (keys: Iterable<string>) => [...keys].sort()

describe('exports', () => {
  it('formo-react-native', () => {
    expect(sorted(Object.keys(lib))).toEqual([
      'Formo',
      'FormoBlueprint',
      'FormoButton',
      'FormoCheckbox',
      'FormoCheckboxes',
      'FormoChecklist',
      'FormoContext',
      'FormoErrors',
      'FormoField',
      'FormoFieldControl',
      'FormoFieldList',
      'FormoForm',
      'FormoGroup',
      'FormoHelp',
      'FormoInput',
      'FormoLabel',
      'FormoProvider',
      'FormoRadios',
      'FormoReadOnly',
      'FormoRest',
      'FormoSelect',
      'FormoStore',
      'FormoSwitch',
      'FormoUneditable',
      'METADATA_FIELDS',
      'MODEL_FIELD_TYPES',
      'MODEL_VERSION',
      'RUNTIME',
      'blankLabel',
      'buildInitialValues',
      'buildTree',
      'builtinRules',
      'collectLeaves',
      'consoleWarning',
      'defaultPolicy',
      'defaultValueFor',
      'defineControl',
      'defineTheme',
      'displayValue',
      'evaluateChecklist',
      'findModelField',
      'firstEnabledOption',
      'fitValues',
      'flattenErrors',
      'flattenOptions',
      'flattenTree',
      'formFromModel',
      'formoTestID',
      'fromJsonSchema',
      'fromLaravel',
      'fromOpenApi',
      'fromZod',
      'groupNamespaces',
      'groupsOf',
      'isControl',
      'isFormoModel',
      'isGroupNode',
      'isHidden',
      'isMultiple',
      'isOptionGroup',
      'isSelected',
      'isUnder',
      'isValueless',
      'leavesOf',
      'mergeSpec',
      'modelPath',
      'multiplePlaceholder',
      'normalize',
      'normalizeOptions',
      'optionLabel',
      'parseLaravelRule',
      'parseModel',
      'parseRule',
      'pickFormValues',
      'proposeDriver',
      'readOnlyText',
      'requirementMessages',
      'rowDefaults',
      'sameValue',
      'selectTriggerText',
      'selectedValues',
      'settleValue',
      'shiftRowPaths',
      'submittableValues',
      'toFormPath',
      'toFormValues',
      'toggleValue',
      'uiStrings',
      'useFormo',
      'useFormoColorScheme',
      'useFormoContext',
      'useFormoField',
      'useFormoFields',
      'useFormoOptions',
      'useFormoState',
      'useFormoValue',
      'validateField',
      'validateFieldAll',
      'validationMessages',
      'visibleError',
    ])
  })

  it('formo-react-native/schema (shared with formo-vue/schema)', () => {
    expect(sorted(Object.keys(schema))).toEqual([
      'METADATA_FIELDS',
      'MODEL_FIELD_TYPES',
      'MODEL_VERSION',
      'RUNTIME',
      'consoleWarning',
      'defaultPolicy',
      'findModelField',
      'formFromModel',
      'fromJsonSchema',
      'fromLaravel',
      'fromOpenApi',
      'fromZod',
      'isFormoModel',
      'mergeSpec',
      'modelPath',
      'parseLaravelRule',
      'parseModel',
      'pickFormValues',
      'proposeDriver',
      'toFormValues',
    ])
  })
})

describe('shapes', () => {
  const store = new FormoStore(kitchenSink())
  const form = store.controller

  const HANDLE = [
    'alias',
    'checklist',
    'disabled',
    'editable',
    'error',
    'errorDisplay',
    'errors',
    'form',
    'invalid',
    'kind',
    'node',
    'options',
    'path',
    'required',
    'setBlur',
    'setValue',
    'touched',
    'value',
  ]
  const BLUEPRINT = ['add', 'canAdd', 'canRemove', 'remove', 'rows']

  it('snapshots (what controls and <FormoField> children receive): fields, subforms, blueprints', () => {
    expect(sorted(Object.keys(store.snapshot('name')))).toEqual(HANDLE)
    expect(sorted(Object.keys(store.snapshot('address')))).toEqual(sorted([...HANDLE, 'fields']))
    expect(sorted(Object.keys(store.snapshot('phones')))).toEqual(sorted([...HANDLE, ...BLUEPRINT]))
  })

  it('live handles (form.fields.*) have every member; group / blueprint ones are undefined elsewhere', () => {
    const all = sorted([...HANDLE, 'fields', ...BLUEPRINT])
    expect(sorted(Object.keys(form.fields.name))).toEqual(all)
    expect(form.fields.name.fields).toBeUndefined()
    expect(form.fields.name.rows).toBeUndefined()
    expect(form.fields.address.fields).toBeDefined()
    expect(form.fields.address.rows).toBeUndefined()
    expect(form.fields.phones.rows).toHaveLength(2)
    expect(form.fields.phones.fields).toBeUndefined()
  })

  it('row handles', () => {
    expect(sorted(Object.keys(form.fields.phones.rows![0]))).toEqual(['canRemove', 'fields', 'index', 'key', 'label', 'path', 'remove'])
  })

  it('the controller and the state', () => {
    expect(sorted(Object.keys(form))).toEqual([
      'allErrors',
      'dirty',
      'errors',
      'field',
      'fields',
      'getDirty',
      'load',
      'outcome',
      'reset',
      'root',
      'setErrors',
      'store',
      'submit',
      'submitting',
      'touched',
      'val',
      'validate',
      'values',
    ])
    expect(sorted(Object.keys(store.getState()))).toEqual(['allErrors', 'checklists', 'dirty', 'errors', 'outcome', 'submitting', 'touched', 'values'])
  })

  it('handles, rows, the controller and the store print as compact summaries (no walking the whole form)', () => {
    expect(JSON.parse(JSON.stringify(form.fields.name))).toEqual({ kind: 'field', path: 'name', value: '', touched: false, editable: true })
    expect(JSON.parse(JSON.stringify(form.fields.phones))).toMatchObject({ kind: 'blueprint', path: 'phones', rows: ['phones[0]', 'phones[1]'] })
    expect(JSON.parse(JSON.stringify(form.fields.phones.rows![1]))).toMatchObject({ index: 1, path: 'phones[1]', label: 'Phone 2' })
    expect(JSON.parse(JSON.stringify(store.snapshot('address')))).toMatchObject({ kind: 'group', fields: ['street', 'city', 'geo'] })
    expect(Object.keys(JSON.parse(JSON.stringify(form))).sort()).toEqual(['dirty', 'errors', 'outcome', 'submitting', 'values'])
    expect(Object.keys(JSON.parse(JSON.stringify(store))).sort()).toContain('checklists')
  })
})
