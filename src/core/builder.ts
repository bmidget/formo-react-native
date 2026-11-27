import type { FieldDef, FieldInput, FormoBuildable } from '../types'
import { formFromModel, type FormFromModelOptions } from '../schema/form'
import type { FormoModel } from '../schema/ir'
import { cleanAlias, isPlainObject } from './utils'

/**
 * Minimal React Native port of Formo's fluent form builder.
 * Pure TypeScript — no React or React Native imports.
 */
export class Formo {
  #def: FieldDef
  #fields: Formo[] = []

  static form(def: FieldDef | string = {}): Formo {
    const d = typeof def === 'string' ? { alias: def } : def
    return new Formo({ alias: 'formo', driver: 'form', ...d })
  }

  static group(alias?: string | FieldDef, def: FieldDef = {}): Formo {
    const d = isPlainObject(alias) ? alias : { ...def, alias }
    return new Formo({ driver: 'group', ...d })
  }

  static fromModel(model: FormoModel, options: FormFromModelOptions = {}): Formo {
    return new Formo(formFromModel(model, options) as FieldDef)
  }

  constructor(def: FieldDef | string = {}) {
    const d = typeof def === 'string' ? { alias: def } : { ...def }
    const fields = d.fields
    delete d.fields
    if (d.alias !== undefined) d.alias = cleanAlias(d.alias)
    this.#def = d

    if (Array.isArray(fields)) {
      for (const f of fields) if (f) this.#fields.push(Formo.#toFormo(f))
    } else if (isPlainObject(fields)) {
      // formo-vue: keys are aliases, strings are drivers, builders keep their identity, falsy entries are skipped
      for (const [alias, f] of Object.entries(fields) as Array<[string, unknown]>) {
        if (!f) continue
        if (f instanceof Formo) {
          f.#def.alias = cleanAlias(alias)
          if (f.#def.driver === 'form') f.#def.driver = 'group'
          this.#fields.push(f)
          continue
        }
        this.#fields.push(new Formo(typeof f === 'string' ? { alias, driver: f } : { ...(f as FieldDef), alias }))
      }
    }
  }

  static #toFormo(input: FieldInput | FormoBuildable | Formo): Formo {
    if (input instanceof Formo) return input
    // Another builder (anything with toSchema()): its definition
    if (!Array.isArray(input) && typeof input === 'object' && typeof (input as FormoBuildable).toSchema === 'function') {
      return new Formo((input as FormoBuildable).toSchema())
    }
    if (typeof input === 'string') return new Formo({ alias: input })
    if (Array.isArray(input)) {
      const [alias, driver, val, opts] = input
      return new Formo({ ...(opts ?? {}), alias, ...(driver ? { driver } : {}), ...(input.length >= 3 ? { val } : {}) })
    }
    return new Formo(input as FieldDef)
  }

  alias(): string | number | undefined {
    return this.#def.alias
  }

  /**
   * Add a field or subform (formo-vue's signatures):
   *
   *   add('username')
   *   add('notes', 'textarea', 'My notes')
   *   add('email', 'input|email', { required: true })        // 3rd arg object = options
   *   add('hobbies', 'checkboxes', ['run'], { opts })          // alias, driver, val, opts
   *   add('notes', { driver: 'textarea', val: 'My notes' })
   *   add('address', Formo.form().add('street'))              // subform (a form added to a form is a group)
   *   add(Formo.group('phones').add('number').padBlueprint(1)) // repeatable rows
   */
  add(aliasOrField: string | number | FieldDef | Formo, driver?: string | FieldDef | Formo, valOrOpts?: unknown, opts?: FieldDef | Formo): this {
    let field: Formo
    const formoArg = [aliasOrField, driver, valOrOpts, opts].find((a) => a instanceof Formo) as Formo | undefined
    if (formoArg) {
      field = formoArg
      if (typeof aliasOrField === 'string' || typeof aliasOrField === 'number') field.#def.alias = cleanAlias(aliasOrField)
      if (typeof driver === 'string') field.#def.driver = driver
      const settings = [driver, valOrOpts, opts].find((a) => isPlainObject(a)) as FieldDef | undefined
      if (settings) Object.assign(field.#def, settings)
    } else if (isPlainObject(aliasOrField)) {
      field = new Formo(aliasOrField as FieldDef)
    } else if (isPlainObject(driver)) {
      field = new Formo({ ...(driver as FieldDef), alias: aliasOrField as string | number })
    } else {
      const def: FieldDef = { ...((opts as FieldDef | undefined) ?? {}), alias: aliasOrField as string | number }
      if (typeof driver === 'string') def.driver = driver
      if (isPlainObject(valOrOpts)) Object.assign(def, valOrOpts)
      else if (valOrOpts !== undefined) def.val = valOrOpts
      field = new Formo(def)
    }
    // "form" is used once: Formo turns added forms into groups
    if (field.#def.driver === 'form') field.#def.driver = 'group'
    this.#fields.push(field)
    return this
  }

  /**
   * Fields that rely on options (select, radios, checkboxes):
   *   addGroup('hobby', 'select', { run: 'Running' }, 'run', { label: 'Hobby' })
   */
  addGroup(alias: string, driver: string, opts: FieldDef['opts'], val?: unknown, settings: FieldDef = {}): this {
    const def: FieldDef = { ...settings, alias, driver, opts }
    if (val !== undefined) def.val = val
    return this.add(def)
  }

  /**
   * Blueprints: make this group repeatable, optionally pre-filled:
   *   Formo.group('phones').add('number').padBlueprint(2)
   *   Formo.group('phones').add('number').padBlueprint([{ number: '555-1234' }])
   */
  padBlueprint(countOrRows: number | Array<Record<string, unknown>> = 1): this {
    this.#def.blueprint = true
    const current = Array.isArray(this.#def.val) ? (this.#def.val as Array<Record<string, unknown>>) : []
    if (typeof countOrRows === 'number') {
      const rows = [...current]
      while (rows.length < countOrRows) rows.push({})
      this.#def.val = rows
    } else {
      this.#def.val = [...countOrRows]
    }
    return this
  }

  find(alias: string): Formo | undefined {
    for (const child of this.#fields) {
      if (String(child.alias()) === alias) return child
      const nested = child.find(alias)
      if (nested) return nested
    }
    return undefined
  }

  remove(alias: string): this {
    this.#fields = this.#fields.filter((f) => String(f.alias()) !== alias)
    return this
  }

  set(key: string, value: unknown): this {
    this.#def[key] = value
    return this
  }

  toSchema(): FieldDef {
    return {
      ...this.#def,
      ...(this.#fields.length > 0 ? { fields: this.#fields.map((f) => f.toSchema()) } : {}),
    }
  }
}
