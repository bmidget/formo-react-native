import React, { act, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach } from 'vitest'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

/** The `dom-strict` project renders every test inside <StrictMode> */
export const STRICT = !!process.env.FORMO_STRICT
/** StrictMode renders twice in development: render-count budgets scale by this */
export const RENDERS = STRICT ? 2 : 1

let mounted: Array<{ root: Root; el: HTMLElement }> = []

afterEach(() => {
  for (const { root, el } of mounted) {
    act(() => root.unmount())
    el.remove()
  }
  mounted = []
  document.body.innerHTML = ''
})

/** Let effects, async validation and checklist evaluation settle */
export async function settle() {
  for (let i = 0; i < 3; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0))
    })
  }
}

export async function render(element: React.ReactElement) {
  const el = document.createElement('div')
  document.body.appendChild(el)
  const root = createRoot(el)
  mounted.push({ root, el })
  await act(async () => root.render(STRICT ? <StrictMode>{element}</StrictMode> : element))
  await settle()
  return el
}

/** An element's text without the check marks of selected / checked choices */
export const label = (el: Element) => (el.textContent ?? '').replace(/✓/g, '')

/** Elements with an ARIA role (optionally with this text) */
export function byRole(role: string, text?: string): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(`[role="${role}"]`)].filter((e) => text === undefined || label(e) === text)
}

export function oneByRole(role: string, text?: string): HTMLElement {
  const found = byRole(role, text)
  if (found.length !== 1) throw new Error(`expected one [role=${role}]${text ? ` "${text}"` : ''}, found ${found.length}`)
  return found[0]
}

export async function press(el: Element) {
  await act(async () => {
    ;(el as HTMLElement).click()
  })
  await settle()
}

/** Type into a react-native-web TextInput */
export async function typeIn(input: HTMLInputElement, text: string) {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    setter.call(input, text)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await settle()
}

/** Run controller calls (submit, val, load…) and let the updates settle */
export async function run(fn: () => unknown) {
  await act(async () => {
    await fn()
  })
  await settle()
}

export const text = () => document.body.textContent ?? ''
