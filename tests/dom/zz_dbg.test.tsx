import React from 'react'
import { it } from 'vitest'
import { useFormo, type FormoController } from '../../src'
import { kitchenSink } from '../fixtures/kitchenSink'
import { render, run, settle, typeIn } from './helpers'
import { OracleHarness } from './oracle'
const log = (m: string) => process.stdout.write(m + '\n')
it('dbg', async () => {
  let form!: FormoController
  const def = kitchenSink()
  function Host() { form = useFormo(def); return <OracleHarness form={form} /> }
  await render(<Host />)
  await settle()
  await run(() => form.validate()); await settle()
  log('errors ' + JSON.stringify(form.errors))
  const orig = (form.store as any).notify.bind(form.store)
  let n = 0
  ;(form.store as any).notify = (paths: Iterable<string>) => { const list = [...paths]; if (++n > 30) throw new Error('notify loop ' + list.join(',')); return orig(list) }
  try { await run(() => form.setErrors({})) } catch (e) { log('ERR ' + String(e).slice(0, 300)) }
  log('cleared, notifies: ' + n)
})
