import type {
  ChecklistItem,
  FieldNode,
  FormoConfig,
  FormoController,
  FormoDefinition,
  FormoFields,
  FormoHandle,
  FormoHandleKind,
  FormoOutcome,
  FormoRowHandle,
} from '../types'
import {
  fitValues,
  isEditable,
  labelResolver,
  submittableValues,
  validateGroups,
  validateLeaves,
} from './fields'
import { uiStrings } from './messages'
import { buildInitialValues, normalize, rowDefaults } from './normalize'
import { settleValue } from './options'
import { evaluateChecklist, parseRules } from './rules'
import {
  buildTree,
  flattenErrors,
  flattenTree,
  leavesOf,
  rowIndexIn,
  shiftRowPaths,
  toFormPath,
  valuePathOf,
  type FormoLeaf,
  type TreeBlueprint,
  type TreeItem,
} from './tree'
import {
  ancestorPaths,
  deepClone,
  deepEqual,
  deepMerge,
  diffDirty,
  getPath,
  humanize,
  interpolate,
  sameLeafValue,
  setIn,
} from './utils'

/**
 * The form's state, framework-free. Everything a component needs to render is
 * read from here through per-path subscriptions, so a keystroke in one field
 * re-renders that field only — not the form, not the screen around it.
 */

/** Everything in a form that changes */
export interface FormoState {
  values: Record<string, any>
  /** The first error per path (groups included; `''` is the form's own) */
  errors: Record<string, string>
  allErrors: Record<string, string[]>
  touched: Record<string, boolean>
  checklists: Record<string, ChecklistItem[]>
  /** A field's value differs from the initial values, or rows were added / removed */
  dirty: boolean
  submitting: boolean
  outcome: FormoOutcome | null
}

export interface FormoStoreOptions {
  initialValues?: Record<string, any>
  /** Form-wide settings (`{ errorDisplay: 'all' }`) — the definition's own `config` wins over these */
  config?: FormoConfig
  onSubmit?: (values: Record<string, any>) => unknown
  onSuccess?: (data: unknown, outcome: FormoOutcome) => void
  onInvalid?: (errors: Record<string, string>, outcome: FormoOutcome) => void
  onRejected?: (outcome: FormoOutcome) => void
  onSettled?: (outcome: FormoOutcome) => void
}

type Listener = () => void

const EMPTY: never[] = Object.freeze([]) as unknown as never[]

/** Equal item by item (`sameLeafValue`: arrays of scalars compare by content) */
function sameDeps(a: unknown[], b: unknown[]): boolean {
  return a.length === b.length && a.every((v, i) => sameLeafValue(v, b[i]))
}

function sameChecklist(a: ChecklistItem[] | undefined, b: ChecklistItem[]): boolean {
  return (
    !!a &&
    a.length === b.length &&
    a.every((item, i) => item.rule === b[i].rule && item.label === b[i].label && item.passed === b[i].passed && item.message === b[i].message)
  )
}

/** Checklists that read other fields (`@refs`, function rules, schemas): re-evaluated on any change */
function readsOtherFields(node: FieldNode): boolean {
  return parseRules(node.rules).some((rule) => !!rule.fn || rule.params.some((p) => typeof p === 'string' && p.startsWith('@')))
}

export class FormoStore {
  definition: FormoDefinition
  options: FormoStoreOptions
  root!: FieldNode
  config: FormoConfig = {}
  baseline!: Record<string, any>
  readonly controller: FormoController

  /* ---- State ------------------------------------------------------------- */
  values!: Record<string, any>
  errors: Record<string, string> = {}
  allErrors: Record<string, string[]> = {}
  touched: Record<string, boolean> = {}
  checklists: Record<string, ChecklistItem[]> = {}
  submitting = false
  outcome: FormoOutcome | null = null
  private dirtyPaths = new Set<string>()
  private structureDirty = false
  private stateCache: FormoState | null = null

  /* ---- Structure (rebuilt only when rows are added / removed, or on load / reset) */
  tree: TreeItem[] = []
  items = new Map<string, TreeItem>()
  leaves: FormoLeaf[] = []
  /** Container path (`''`, a group's path, a row's path) → its items */
  private children = new Map<string, TreeItem[]>()
  /** Fields whose state depends on every value (`editable` functions) */
  private valueDependents: string[] = []
  /**
   * `namespaces: false` groups: their value is the object their fields live in
   * (not at their own path) — value path → the groups showing it
   */
  private valueWatchers = new Map<string, string[]>()
  private checklistPaths = new Set<string>()
  private globalChecklists = new Set<string>()
  private labelFor: (path: string) => string = (p) => p

  /* ---- Row keys ---------------------------------------------------------- */
  private rowKeys = new Map<string, number[]>()
  private nextKey = 0

  /* ---- Subscriptions & caches ------------------------------------------- */
  private listeners = new Map<string, Set<Listener>>()
  private allListeners = new Set<Listener>()
  private pendingNotify = false
  private handles = new Map<string, FormoHandle>()
  private snapshots = new Map<string, { deps: unknown[]; obj: FormoHandle }>()
  private fieldsCache = new Map<string, { handles: FormoHandle[]; obj: FormoFields }>()
  private rowsCache = new Map<string, FormoRowHandle[]>()
  private rowCache = new Map<string, FormoRowHandle>()
  private checklistRuns = new Map<string, number>()
  private submitLock: Promise<boolean> | null = null
  private configKey: string
  private initialValues: Record<string, any> | undefined
  /** The definition's content (a builder's `toSchema()`), to tell a new object from a new definition */
  private schema: unknown

  constructor(definition: FormoDefinition, options: FormoStoreOptions = {}) {
    this.definition = definition
    this.options = options
    this.configKey = JSON.stringify(options.config ?? {})
    this.initialValues = options.initialValues
    this.schema = schemaOf(definition)
    this.root = normalize(definition)
    this.config = { ...options.config }
    this.baseline = this.computeBaseline()
    this.values = deepClone(this.baseline)
    this.rebuild()
    this.recomputeDirty()
    this.controller = createController(this)
    this.runChecklists(this.checklistPaths)
  }

  /* ======================================================================== */
  /*  Subscriptions                                                           */
  /* ======================================================================== */

  /** Listen to one path: its value, error, touched state, checklist — and what's below it structurally */
  subscribe = (path: string, listener: Listener): (() => void) => {
    let set = this.listeners.get(path)
    if (!set) this.listeners.set(path, (set = new Set()))
    set.add(listener)
    return () => {
      set!.delete(listener)
      if (!set!.size) this.listeners.delete(path)
    }
  }

  /** Listen to every change (form-wide selectors: `useFormoState`) */
  subscribeAll = (listener: Listener): (() => void) => {
    this.allListeners.add(listener)
    return () => this.allListeners.delete(listener)
  }

  /** A summary when printed / serialized (the store references the whole form) */
  toJSON() {
    return this.getState()
  }

  /** Everything that changes, as one immutable object (a new one after each change) */
  getState = (): FormoState => {
    if (!this.stateCache) {
      this.stateCache = {
        values: this.values,
        errors: this.errors,
        allErrors: this.allErrors,
        touched: this.touched,
        checklists: this.checklists,
        dirty: this.dirtyPaths.size > 0 || this.structureDirty,
        submitting: this.submitting,
        outcome: this.outcome,
      }
    }
    return this.stateCache
  }

  private notify(paths: Iterable<string>) {
    this.stateCache = null
    const fns = new Set<Listener>()
    for (const path of paths) this.listeners.get(path)?.forEach((fn) => fns.add(fn))
    this.allListeners.forEach((fn) => fns.add(fn))
    fns.forEach((fn) => fn())
  }

  private notifyEverything() {
    this.notify(this.listeners.keys())
  }

  /**
   * A value changed at `path`: the field, the groups above it, `namespaces: false`
   * groups whose values object contains it, fields depending on every value
   */
  private notifyValue(path: string) {
    const above = [path, ...ancestorPaths(path)]
    const watchers = this.valueWatchers.size ? above.flatMap((p) => this.valueWatchers.get(p) ?? []) : []
    this.notify([...above, ...watchers, ...this.valueDependents])
  }

  /* ======================================================================== */
  /*  Sync with the React side                                               */
  /* ======================================================================== */

  /**
   * Called while rendering `useFormo`: take a new definition, `config` or
   * `initialValues` into account without notifying (React forbids updates
   * during render) — `flush()` does it after commit. Returns whether anything changed.
   */
  sync(definition: FormoDefinition, options: FormoStoreOptions): boolean {
    this.options = options
    const configKey = JSON.stringify(options.config ?? {})
    if (definition !== this.definition && configKey === this.configKey) {
      // A new object (an inline definition, a builder made while rendering): rebuild only if its content changed
      const schema = schemaOf(definition)
      if (deepEqual(schema, this.schema)) this.definition = definition
      else this.schema = schema
    }
    if (definition !== this.definition || configKey !== this.configKey) {
      this.definition = definition
      this.schema = schemaOf(definition)
      this.configKey = configKey
      this.config = { ...options.config }
      this.root = normalize(definition)
      this.initialValues = options.initialValues
      this.baseline = this.computeBaseline()
      // Keep what the user typed; new fields get their defaults
      this.values = fitValues(this.root, deepMerge(buildInitialValues(this.root, this.config), deepClone(this.values)), this.config)
      this.rebuild()
      this.recomputeDirty()
      this.runChecklists(this.checklistPaths)
      this.pendingNotify = true
    } else if (options.initialValues !== this.initialValues) {
      const changed = !deepEqual(options.initialValues, this.initialValues)
      this.initialValues = options.initialValues
      if (changed) {
        this.baseline = this.computeBaseline()
        this.recomputeDirty()
        this.pendingNotify = true
      }
    }
    return this.pendingNotify
  }

  /** Notify what `sync()` changed (after commit) */
  flush() {
    if (!this.pendingNotify) return
    this.pendingNotify = false
    this.notifyEverything()
  }

  /* ======================================================================== */
  /*  Structure                                                               */
  /* ======================================================================== */

  private computeBaseline(): Record<string, any> {
    const initial = buildInitialValues(this.root, this.config)
    return fitValues(this.root, deepMerge(initial, deepClone(this.initialValues ?? {})), this.config)
  }

  /** Rebuild the tree for the current values (after a structural change) */
  private rebuild() {
    this.tree = buildTree(this.root, this.values, this.config)
    const all = flattenTree(this.tree)
    this.items = new Map(all.map((item) => [item.path, item]))
    this.leaves = leavesOf(this.tree)
    this.children = new Map([['', this.tree]])
    for (const item of all) {
      if (item.kind === 'group') this.children.set(item.path, item.children)
      if (item.kind === 'blueprint') {
        for (const row of item.rows) this.children.set(row.path, row.children)
        this.keysOf(item.path, item.rows.length)
      }
    }
    this.valueDependents = this.leaves.filter((l) => typeof l.node.editable === 'function').map((l) => l.path)
    this.valueWatchers = new Map()
    for (const item of all) {
      if (item.kind !== 'group' || item.childPrefix === item.path) continue
      this.valueWatchers.set(item.childPrefix, [...(this.valueWatchers.get(item.childPrefix) ?? []), item.path])
    }
    this.checklistPaths = new Set(this.leaves.filter((l) => l.errorDisplay === 'checklist').map((l) => l.path))
    this.globalChecklists = new Set(
      this.leaves.filter((l) => this.checklistPaths.has(l.path) && readsOtherFields(l.node)).map((l) => l.path),
    )
    this.labelFor = labelResolver(this.leaves)
    // Checklists of fields that are gone
    const stale = Object.keys(this.checklists).filter((p) => !this.checklistPaths.has(p))
    if (stale.length) {
      const next = { ...this.checklists }
      for (const p of stale) delete next[p]
      this.checklists = next
    }
    this.pruneMissingRows(all.filter((i): i is TreeBlueprint => i.kind === 'blueprint'))
  }

  /**
   * Rows that are gone (fewer rows after `load()`, `val()`, `reset()`) take their
   * errors and touched state with them — a row added later at that index starts clean
   */
  private pruneMissingRows(blueprints: TreeBlueprint[]) {
    if (!blueprints.length) return
    const gone = (path: string) =>
      blueprints.some((bp) => {
        const row = rowIndexIn(path, bp.path)
        return row !== undefined && row >= bp.rows.length
      })
    const prune = <T>(record: Record<string, T>): Record<string, T> => {
      const keys = Object.keys(record).filter(gone)
      if (!keys.length) return record
      const next = { ...record }
      for (const key of keys) delete next[key]
      return next
    }
    this.errors = prune(this.errors)
    this.allErrors = prune(this.allErrors)
    this.touched = prune(this.touched)
    this.checklists = prune(this.checklists)
  }

  private recomputeDirty() {
    this.dirtyPaths = new Set(this.leaves.filter((l) => !deepEqual(getPath(this.values, l.path), getPath(this.baseline, l.path))).map((l) => l.path))
    this.structureDirty = [...this.items.values()].some((item) => {
      if (item.kind !== 'blueprint') return false
      const base = getPath(this.baseline, item.path)
      return !Array.isArray(base) || base.length !== item.rows.length
    })
  }

  /** Replace every value (structural changes, load, reset): rebuild, notify everyone */
  private replaceValues(values: Record<string, any>) {
    this.values = values
    this.rebuild()
    this.recomputeDirty()
    this.notifyEverything()
    this.runChecklists(this.checklistPaths)
  }

  /** Keys of a blueprint's rows: the ones we have (rows changed from outside keep theirs), new rows get new ones */
  private keysOf(path: string, length: number): number[] {
    let keys = this.rowKeys.get(path) ?? []
    if (keys.length === length) return keys
    if (keys.length > length) keys = keys.slice(0, length)
    while (keys.length < length) keys = [...keys, this.nextKey++]
    this.rowKeys.set(path, keys)
    return keys
  }

  /* ======================================================================== */
  /*  Values                                                                  */
  /* ======================================================================== */

  getValue(path: string): unknown {
    return path === '' ? this.values : getPath(this.values, path)
  }

  /**
   * Set a value. A field's value is written in place of the old one (only the
   * objects along its path are copied) and notifies that field, the groups above
   * it, and fields depending on every value. Anything else (a group, a blueprint's
   * rows) is a structural change.
   */
  setValue(path: string, value: unknown) {
    const item = this.items.get(path)
    if (item?.kind === 'field') {
      const next = item.node.driver === 'select' ? settleValue(item.node, value) : value
      if (Object.is(getPath(this.values, path), next)) return
      this.values = setIn(this.values, path, next)
      if (deepEqual(next, getPath(this.baseline, path))) this.dirtyPaths.delete(path)
      else this.dirtyPaths.add(path)
      this.notifyValue(path)
      this.runChecklistsAfter(path)
      return
    }
    const written = path === '' ? (value as Record<string, any>) : setIn(this.values, path, value)
    this.replaceValues(fitValues(this.root, deepClone(written), this.config))
  }

  load(next: Record<string, any>) {
    this.replaceValues(fitValues(this.root, deepMerge(deepClone(this.values), deepClone(next)), this.config))
  }

  reset(next?: Record<string, any>) {
    this.errors = {}
    this.allErrors = {}
    this.touched = {}
    // Like formo-vue: the given values over the initial ones (a partial reset keeps the other fields' initial values)
    this.replaceValues(next ? fitValues(this.root, deepMerge(deepClone(this.baseline), deepClone(next)), this.config) : deepClone(this.baseline))
  }

  getDirty(): Record<string, unknown> {
    return diffDirty(this.values, this.baseline)
  }

  touch(path: string) {
    if (this.touched[path]) return
    this.touched = { ...this.touched, [path]: true }
    this.notify([path])
  }

  /* ======================================================================== */
  /*  Blueprint rows                                                          */
  /* ======================================================================== */

  addRow(path: string, rowValues: Record<string, unknown> = {}) {
    const item = this.items.get(path)
    if (item?.kind !== 'blueprint') return
    if (item.node.max !== undefined && item.rows.length >= item.node.max) return
    const rows = getPath(this.values, path)
    const row = deepMerge(rowDefaults(item.node, item.config), deepClone(rowValues))
    const written = setIn(this.values, path, [...(Array.isArray(rows) ? rows : []), row])
    this.replaceValues(fitValues(this.root, deepClone(written), this.config))
  }

  removeRow(path: string, index: number) {
    const item = this.items.get(path)
    if (item?.kind !== 'blueprint') return
    const length = item.rows.length
    if (index < 0 || index >= length || length <= (item.node.min ?? 0)) return

    // The rows after it move up: so do their keys, errors, touched state, checklists — and the keys of blueprints inside them
    const keys = [...this.keysOf(path, length)]
    keys.splice(index, 1)
    this.rowKeys = new Map(Object.entries(shiftRowPaths(Object.fromEntries(this.rowKeys), path, index)))
    this.rowKeys.set(path, keys)
    this.errors = shiftRowPaths(this.errors, path, index)
    this.allErrors = shiftRowPaths(this.allErrors, path, index)
    this.touched = shiftRowPaths(this.touched, path, index)
    this.checklists = shiftRowPaths(this.checklists, path, index)

    const rows = getPath(this.values, path)
    const written = setIn(this.values, path, Array.isArray(rows) ? rows.filter((_, i) => i !== index) : [])
    this.replaceValues(fitValues(this.root, deepClone(written), this.config))
  }

  /* ======================================================================== */
  /*  Errors, validation, checklists                                          */
  /* ======================================================================== */

  /** Replace the errors, notifying only the paths whose errors changed (unchanged lists keep their identity) */
  private setErrorState(errors: Record<string, string>, allErrors: Record<string, string[]>) {
    const changed = new Set<string>()
    const nextAll: Record<string, string[]> = {}
    for (const [path, list] of Object.entries(allErrors)) {
      const prev = this.allErrors[path]
      nextAll[path] = prev && sameLeafValue(prev, list) ? prev : list
      if (nextAll[path] !== prev) changed.add(path)
    }
    for (const path of Object.keys(this.allErrors)) if (!(path in allErrors)) changed.add(path)
    for (const path of new Set([...Object.keys(errors), ...Object.keys(this.errors)])) {
      if (errors[path] !== this.errors[path]) changed.add(path)
    }
    this.errors = errors
    this.allErrors = nextAll
    this.notify(changed)
  }

  setErrors(input: Record<string, unknown>) {
    const all = flattenErrors(input, (p) => this.items.has(p))
    const flat: Record<string, string> = {}
    for (const [path, list] of Object.entries(all)) flat[path] = list[0]
    this.setErrorState(flat, all)
  }

  /** Validate fields, then group rules; store and return the errors */
  async runValidation(): Promise<Record<string, string>> {
    const values = this.values
    const result = await validateLeaves(this.leaves, values)
    await validateGroups(this.tree, values, result.errors, result.allErrors)
    this.setErrorState(result.errors, result.allErrors)
    return result.errors
  }

  async validate(): Promise<boolean> {
    return Object.keys(await this.runValidation()).length === 0
  }

  /** After a field changed: its own checklist, and checklists reading other fields */
  private runChecklistsAfter(path: string) {
    if (!this.checklistPaths.size) return
    const targets = new Set(this.globalChecklists)
    if (this.checklistPaths.has(path)) targets.add(path)
    if (targets.size) this.runChecklists(targets)
  }

  /** Evaluate checklists (async); a result only lands if it's the latest for its path and differs */
  private runChecklists(paths: Iterable<string>) {
    for (const path of paths) {
      const leaf = this.items.get(path)
      if (leaf?.kind !== 'field') continue
      const run = (this.checklistRuns.get(path) ?? 0) + 1
      this.checklistRuns.set(path, run)
      const values = this.values
      const parentValues = leaf.parentPath ? (getPath(values, leaf.parentPath) ?? {}) : values
      void evaluateChecklist(leaf.node, getPath(values, path), values, path, { parentValues, labelFor: this.labelFor }).then((items) => {
        if (this.checklistRuns.get(path) !== run || sameChecklist(this.checklists[path], items)) return
        this.checklists = { ...this.checklists, [path]: items }
        this.notify([path])
      })
    }
  }

  /* ======================================================================== */
  /*  Submit                                                                  */
  /* ======================================================================== */

  private setStatus(submitting: boolean, outcome?: FormoOutcome) {
    this.submitting = submitting
    if (outcome) this.outcome = outcome
    this.notify([])
  }

  submit(handler?: (values: Record<string, any>) => unknown): Promise<boolean> {
    if (this.submitLock) return this.submitLock
    const options = this.options
    const run = (async () => {
      this.setStatus(true)
      const settle = (outcome: FormoOutcome, ok: boolean) => {
        this.setStatus(this.submitting, outcome)
        return ok
      }
      try {
        const errors = await this.runValidation()
        if (Object.keys(errors).length) {
          const inv: FormoOutcome = { result: 'invalid', errors }
          settle(inv, false)
          options.onInvalid?.(errors, inv)
          options.onSettled?.(inv)
          return false
        }
        const fn = handler ?? options.onSubmit
        const data = fn ? await fn(submittableValues(this.tree, this.values)) : undefined
        if (data === false) {
          const rej: FormoOutcome = { result: 'rejected', reason: 'handler' }
          settle(rej, false)
          options.onRejected?.(rej)
          options.onSettled?.(rej)
          return false
        }
        const ok: FormoOutcome = { result: 'success', data }
        settle(ok, true)
        options.onSuccess?.(data, ok)
        options.onSettled?.(ok)
        return true
      } catch (err) {
        const rej: FormoOutcome = { result: 'rejected', reason: 'error', error: err }
        settle(rej, false)
        options.onRejected?.(rej)
        options.onSettled?.(rej)
        return false
      } finally {
        this.submitLock = null
        this.setStatus(false)
      }
    })()
    this.submitLock = run
    return run
  }

  /* ======================================================================== */
  /*  Handles                                                                 */
  /* ======================================================================== */

  /** The live handle of a path — one object per path; its getters read the current state */
  handleAt(path: string): FormoHandle {
    let handle = this.handles.get(path)
    if (!handle) {
      handle = createLiveHandle(this, path)
      this.handles.set(path, handle)
    }
    return handle
  }

  /** By path (as written, or a server's `phones.0.number`), else by alias — the shallowest match */
  field(pathOrAlias: string): FormoHandle | undefined {
    if (this.items.has(pathOrAlias)) return this.handleAt(pathOrAlias)
    const formPath = toFormPath(pathOrAlias, (p) => this.items.has(p))
    if (this.items.has(formPath)) return this.handleAt(formPath)
    let best: TreeItem | undefined
    for (const item of this.items.values()) {
      if (String(item.node.alias) === pathOrAlias && (!best || item.depth < best.depth)) best = item
    }
    return best ? this.handleAt(best.path) : undefined
  }

  /** The handles of a container (`''`, a group, a row), by alias — the same object while they're the same */
  fieldsOf(containerPath: string): FormoFields {
    const items = this.children.get(containerPath) ?? EMPTY
    const handles = items.map((item) => this.handleAt(item.path))
    const cached = this.fieldsCache.get(containerPath)
    if (cached && cached.handles.length === handles.length && cached.handles.every((h, i) => h === handles[i])) return cached.obj
    const obj: Record<string, FormoHandle> = {}
    items.forEach((item, i) => (obj[String(item.node.alias)] = handles[i]))
    this.fieldsCache.set(containerPath, { handles, obj })
    return obj
  }

  /** A blueprint's rows — the same array while nothing about them changed */
  rowsOf(path: string): FormoRowHandle[] {
    const item = this.items.get(path)
    if (item?.kind !== 'blueprint') return EMPTY
    const keys = this.keysOf(path, item.rows.length)
    const canRemove = item.rows.length > (item.node.min ?? 0)
    const rows = item.rows.map((row) => {
      const key = keys[row.index]
      const label = rowLabel(item, row.index)
      const fields = this.fieldsOf(row.path)
      const cacheKey = `${path}#${key}`
      const cached = this.rowCache.get(cacheKey)
      if (cached && cached.index === row.index && cached.path === row.path && cached.label === label && cached.canRemove === canRemove && cached.fields === fields) {
        return cached
      }
      const handle: FormoRowHandle = {
        key,
        index: row.index,
        path: row.path,
        label,
        fields,
        canRemove,
        remove: () => this.removeRow(path, row.index),
      }
      withToJSON(handle, () => ({ key, index: row.index, path: row.path, label }))
      this.rowCache.set(cacheKey, handle)
      return handle
    })
    const cached = this.rowsCache.get(path)
    if (cached && sameLeafValue(cached, rows)) return cached
    this.rowsCache.set(path, rows)
    return rows
  }

  /** What a handle shows right now, as a plain object — the same object until something in it changes */
  snapshot(path: string, withValue = true): FormoHandle {
    const key = `${withValue ? 'v' : 's'}|${path}`
    const cached = this.snapshots.get(key)
    const item = this.items.get(path)
    // A path that's gone (its row was removed): keep what was last shown until it unmounts
    if (!item) return cached?.obj ?? this.handleAt(path)

    const { node } = item
    const value = withValue ? this.valueOf(item) : undefined
    const editable = item.kind === 'field' ? isEditable(item, this.values) : true
    const fields = item.kind === 'group' ? this.fieldsOf(path) : undefined
    const rows = item.kind === 'blueprint' ? this.rowsOf(path) : undefined
    const canAdd = item.kind === 'blueprint' ? node.max === undefined || item.rows.length < node.max : undefined
    const canRemove = item.kind === 'blueprint' ? item.rows.length > (node.min ?? 0) : undefined
    const deps = [
      node,
      item.kind,
      value,
      this.errors[path],
      this.allErrors[path],
      this.touched[path],
      editable,
      this.checklists[path],
      item.kind === 'field' ? item.errorDisplay : undefined,
      fields,
      rows,
      canAdd,
      canRemove,
    ]
    if (cached && sameDeps(cached.deps, deps)) return cached.obj

    const live = this.handleAt(path)
    const error = this.errors[path]
    const obj: FormoHandle = {
      kind: item.kind,
      path,
      alias: node.alias,
      node,
      form: this.controller,
      value: withValue ? value : live.value,
      error,
      errors: this.allErrors[path] ?? (error ? [error] : EMPTY),
      invalid: Boolean(error),
      touched: Boolean(this.touched[path]),
      required: node.required,
      editable,
      disabled: node.disabled,
      errorDisplay: item.kind === 'field' ? item.errorDisplay : 'first',
      checklist: this.checklists[path] ?? EMPTY,
      options: node.options,
      setValue: live.setValue,
      setBlur: live.setBlur,
    }
    if (fields) obj.fields = fields
    if (rows) {
      obj.rows = rows
      obj.add = live.add
      obj.remove = live.remove
      obj.canAdd = canAdd
      obj.canRemove = canRemove
    }
    withToJSON(obj, () => handleJSON(obj))
    this.snapshots.set(key, { deps, obj })
    return obj
  }

  /** A field's value; a subform's values object; a blueprint's rows */
  valueOf(item: TreeItem): unknown {
    if (item.kind === 'field') return getPath(this.values, item.path)
    const valuePath = valuePathOf(item)
    return valuePath === '' ? this.values : getPath(this.values, valuePath)
  }
}

/**
 * Handles reach the whole form through their getters (`form`, `fields`, `rows`…):
 * printing or `JSON.stringify`-ing one would walk — or loop through — all of it.
 * Their `toJSON` is a compact summary instead (non-enumerable: spreading and
 * destructuring are unaffected).
 */
function handleJSON(h: FormoHandle) {
  return {
    kind: h.kind,
    path: h.path,
    value: h.value,
    error: h.error,
    touched: h.touched,
    editable: h.editable,
    ...(h.fields ? { fields: Object.keys(h.fields) } : {}),
    ...(h.rows ? { rows: h.rows.map((r) => r.path) } : {}),
  }
}
function withToJSON<T extends object>(obj: T, toJSON: () => unknown): T {
  Object.defineProperty(obj, 'toJSON', { value: toJSON, enumerable: false })
  return obj
}

/** A definition's content: a builder's schema, or the definition object itself */
function schemaOf(definition: FormoDefinition): unknown {
  return typeof (definition as { toSchema?: unknown }).toSchema === 'function' ? (definition as { toSchema(): unknown }).toSchema() : definition
}

/** A blueprint row's heading: `rowLabel` (`:index` from 1, `:label`), default ":label #:index" */
function rowLabel(item: TreeBlueprint, index: number): string {
  const label = item.node.label || humanize(item.node.alias)
  return interpolate(item.node.rowLabel ?? uiStrings.rowLabel, { label, index: index + 1 })
}

/** A live handle: stable identity, every getter reads the store's current state (formo-vue's handles) */
function createLiveHandle(store: FormoStore, path: string): FormoHandle {
  let lastNode: FieldNode | undefined
  let lastKind: FormoHandleKind = 'field'
  const item = () => {
    const found = store.items.get(path)
    if (found) {
      lastNode = found.node
      lastKind = found.kind
    }
    return found
  }
  const node = () => item()?.node ?? (lastNode as FieldNode)
  const kind = () => item()?.kind ?? lastKind

  const setValue = (value: unknown) => {
    const it = item()
    store.setValue(it && it.kind === 'group' ? valuePathOf(it) : path, value)
  }
  const setBlur = () => store.touch(path)
  const add = (values?: Record<string, unknown>) => store.addRow(path, values)
  const remove = (index: number) => store.removeRow(path, index)

  const handle = {
    get kind() {
      return kind()
    },
    path,
    get alias() {
      return node()?.alias ?? path
    },
    get node() {
      return node()
    },
    get form() {
      return store.controller
    },
    get value() {
      const it = item()
      return it ? store.valueOf(it) : getPath(store.values, path)
    },
    get error() {
      return store.errors[path]
    },
    get errors() {
      return store.allErrors[path] ?? (store.errors[path] ? [store.errors[path]] : EMPTY)
    },
    get invalid() {
      return Boolean(store.errors[path])
    },
    get touched() {
      return Boolean(store.touched[path])
    },
    get required() {
      return node()?.required ?? false
    },
    get editable() {
      const it = item()
      return it?.kind === 'field' ? isEditable(it, store.values) : true
    },
    get disabled() {
      return node()?.disabled ?? false
    },
    get errorDisplay() {
      const it = item()
      return it?.kind === 'field' ? it.errorDisplay : 'first'
    },
    get checklist() {
      return store.checklists[path] ?? EMPTY
    },
    get options() {
      return node()?.options ?? EMPTY
    },
    setValue,
    setBlur,
    get fields() {
      return kind() === 'group' ? store.fieldsOf(path) : undefined
    },
    get rows() {
      return kind() === 'blueprint' ? store.rowsOf(path) : undefined
    },
    get add() {
      return kind() === 'blueprint' ? add : undefined
    },
    get remove() {
      return kind() === 'blueprint' ? remove : undefined
    },
    get canAdd() {
      const it = item()
      return it?.kind === 'blueprint' ? it.node.max === undefined || it.rows.length < it.node.max : undefined
    },
    get canRemove() {
      const it = item()
      return it?.kind === 'blueprint' ? it.rows.length > (it.node.min ?? 0) : undefined
    },
  } as FormoHandle
  return withToJSON(handle, () => handleJSON(handle))
}

/** The controller `useFormo` returns: stable, its getters read the current state (not reactive — see `useFormoState`) */
function createController(store: FormoStore): FormoController {
  function val(path: string, ...rest: unknown[]): any {
    if (rest.length === 0) return store.getValue(path)
    store.setValue(path, rest[0])
    return rest[0]
  }
  const controller: FormoController = {
    store,
    get root() {
      return store.root
    },
    get values() {
      return store.values
    },
    get errors() {
      return store.errors
    },
    get allErrors() {
      return store.allErrors
    },
    get touched() {
      return store.touched
    },
    get dirty() {
      return store.getState().dirty
    },
    get submitting() {
      return store.submitting
    },
    get outcome() {
      return store.outcome
    },
    get fields() {
      return store.fieldsOf('')
    },
    field: (pathOrAlias) => store.field(pathOrAlias),
    val,
    load: (values) => store.load(values),
    reset: (values) => store.reset(values),
    getDirty: () => store.getDirty(),
    setErrors: (errors) => store.setErrors(errors),
    validate: () => store.validate(),
    submit: (handler) => store.submit(handler),
  }
  return withToJSON(controller, () => {
    const { values, errors, dirty, submitting, outcome } = store.getState()
    return { values, errors, dirty, submitting, outcome }
  })
}
