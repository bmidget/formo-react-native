import React, { StrictMode } from 'react'
import { describe, expect, it } from 'vitest'
import { byRole, label, oneByRole, press, render, text } from './helpers'
import { makeHarness } from './harness'

const trigger = () => oneByRole('combobox')
const option = (name: string) => {
  const found = [...byRole('radio'), ...byRole('checkbox')].filter((e) => label(e) === name)
  if (found.length !== 1) throw new Error(`option "${name}": ${found.length} found`)
  return found[0]
}

describe('FormoSelect', () => {
  it('blank: true — "Select item" until something is picked; picking closes the list', async () => {
    const { Harness, latest } = makeHarness()
    await render(<Harness def={{ fields: { color: { driver: 'select', blank: true, opts: { r: 'Red', g: 'Green' } } } }} />)

    expect(latest.form!.values.color).toBeNull()
    expect(trigger().textContent).toContain('Select item')
    expect(trigger().getAttribute('aria-expanded')).toBe('false')

    await press(trigger())
    expect(trigger().getAttribute('aria-expanded')).toBe('true')
    expect(option('Select item').getAttribute('aria-checked')).toBe('true')

    await press(option('Green'))
    expect(latest.form!.values.color).toBe('g')
    expect(trigger().getAttribute('aria-expanded')).toBe('false')
    expect(trigger().textContent).toContain('Green')
    expect(latest.form!.touched.color).toBe(true)

    // back to the blank option → null
    await press(trigger())
    await press(option('Select item'))
    expect(latest.form!.values.color).toBeNull()
  })


  it('no blank — shows and holds the first enabled option, like a browser <select>', async () => {
    const { Harness, latest } = makeHarness()
    await render(
      <Harness
        def={{
          fields: { size: { driver: 'select', opts: [{ value: 's', label: 'Small', disabled: true }, { value: 'm', label: 'Medium' }, 'l'] } },
        }}
      />,
    )
    expect(latest.form!.values.size).toBe('m')
    expect(trigger().textContent).toContain('Medium')
    expect(latest.form!.dirty).toBe(false)

    // disabled options can't be picked
    await press(trigger())
    expect(option('Small').getAttribute('aria-disabled')).toBe('true')
    await press(option('Small'))
    expect(latest.form!.values.size).toBe('m')

    await press(option('l'))
    expect(latest.form!.values.size).toBe('l')
  })

  it('attr.multiple — "Select items", toggles in option order, stays open until Done', async () => {
    const { Harness, latest } = makeHarness()
    await render(
      <Harness def={{ fields: { tags: { driver: 'select', attr: { multiple: true }, blank: true, opts: ['vue', 'react', 'svelte'] } } }} />,
    )
    expect(latest.form!.values.tags).toEqual([])
    expect(trigger().textContent).toContain('Select items')

    await press(trigger())
    // no blank option in a multiple select
    expect(byRole('radio')).toHaveLength(0)
    await press(option('svelte'))
    await press(option('vue'))
    expect(latest.form!.values.tags).toEqual(['vue', 'svelte'])
    expect(trigger().getAttribute('aria-expanded')).toBe('true')
    expect(option('vue').getAttribute('aria-checked')).toBe('true')

    await press(option('vue'))
    expect(latest.form!.values.tags).toEqual(['svelte'])

    await press(oneByRole('button', 'Done'))
    expect(trigger().getAttribute('aria-expanded')).toBe('false')
    expect(trigger().textContent).toContain('svelte')
  })

  it('option groups: headers, and disabled groups disable their options', async () => {
    const { Harness, latest } = makeHarness()
    await render(
      <Harness
        def={{
          fields: {
            activity: {
              driver: 'select',
              blank: 'Pick one',
              opts: [
                { label: 'Exercise', options: [{ value: 'run', label: 'Running' }] },
                { label: 'Retired', disabled: true, options: [{ value: 'golf', label: 'Golf' }] },
              ],
            },
          },
        }}
      />,
    )
    expect(trigger().textContent).toContain('Pick one')
    await press(trigger())
    expect(text()).toContain('Exercise')
    expect(text()).toContain('Retired')
    await press(option('Golf'))
    expect(latest.form!.values.activity).toBeNull()
    await press(option('Running'))
    expect(latest.form!.values.activity).toBe('run')
  })

  it('keeps option value types (numbers stay numbers)', async () => {
    const { Harness, latest } = makeHarness()
    await render(<Harness def={{ fields: { n: { driver: 'select', blank: true, opts: [[1, 'One'], [2, 'Two']] } } }} />)
    await press(trigger())
    await press(option('Two'))
    expect(latest.form!.values.n).toBe(2)
  })

  it('opens under React StrictMode (react-native-web Modal portals)', async () => {
    const { Harness, latest } = makeHarness()
    await render(
      <StrictMode>
        <Harness def={{ fields: { color: { driver: 'select', blank: true, opts: { r: 'Red', g: 'Green' } } } }} />
      </StrictMode>,
    )
    await press(trigger())
    await press(option('Green'))
    expect(latest.form!.values.color).toBe('g')
  })
})
