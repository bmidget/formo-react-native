import React from 'react'
import { FormoForm, useFormo, type FormoController, type FormoDefinition, type UseFormoOptions } from '../../src'

/** A form rendered with its default layout; `latest.form` is the controller after the last render */
export function makeHarness() {
  const latest: { form: FormoController | null } = { form: null }
  function Harness({ def, options }: { def: FormoDefinition; options?: UseFormoOptions }) {
    const form = options ? useFormo(def, options) : useFormo(def)
    latest.form = form
    return <FormoForm form={form} />
  }
  return { Harness, latest }
}
