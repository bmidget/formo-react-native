import React, { useMemo, useRef } from 'react'
import { StyleSheet, Text, useColorScheme, View, type ViewProps } from 'react-native'
import type {
  ComponentRef,
  FormoConfig,
  FormoController,
  FormoDefinition,
  FormoFieldHandle,
  FormoFieldSlots,
  FormoTheme,
  FormoViews,
} from '../types'
import { useFormo, type UseFormoOptions } from '../hooks/useFormo'
import { useFormoFields, useFormoState } from '../hooks/subscriptions'
import {
  FormoClaimedContext,
  FormoColorSchemeContext,
  FormoContext,
  FormoOptionsContext,
  useFormoColorScheme,
  useFormoOptions,
} from './FormoContext'
import { FormoFieldList } from './FormoGroup'
import { palette } from './palette'

export interface FormoFormProps extends ViewProps {
  form: FormoDefinition | FormoController
  options?: UseFormoOptions
  /**
   * Form-wide settings (`{ errorDisplay: 'checklist' }`) when `form` is a definition.
   * With a controller, pass them to `useFormo(def, { config })` instead.
   */
  config?: FormoConfig
  /** Reusable theme bundle from `defineTheme()` */
  theme?: FormoTheme
  /** Override controls (`input`, `input|email`, `switch`, or named components) for this form */
  components?: Record<string, ComponentRef>
  /** Override view components (`field`, `label`, `help`, `checklist`, `errors`) for this form */
  views?: FormoViews
  /** Per-field or per-region slots (`{ 'price.input': ..., email: (field) => ... }`) */
  slots?: Record<string, FormoFieldSlots | ((field: FormoFieldHandle) => React.ReactNode)>
  colorScheme?: 'light' | 'dark'
  children?: React.ReactNode
}

function isController(value: FormoDefinition | FormoController): value is FormoController {
  return typeof (value as FormoController)?.validate === 'function' && typeof (value as FormoController)?.submit === 'function'
}

/** The form's own error (`errors['']`), then every field, subform and blueprint — or your children */
function FormoFormBody({ form, children }: { form: FormoController; children?: React.ReactNode }) {
  const colors = palette[useFormoColorScheme()]
  const formError = useFormoState(form, (s) => s.errors[''])
  const fields = useFormoFields(form)
  return (
    <>
      {formError ? (
        <Text testID={`${form.root.alias}-form-error`} role="alert" style={[styles.formError, { color: colors.danger, borderColor: colors.invalid }]}>
          {formError}
        </Text>
      ) : null}
      {children ?? <FormoFieldList fields={fields} />}
    </>
  )
}

function FormoFormProviders({
  controller,
  theme,
  components,
  views,
  slots,
  children,
  ...rest
}: {
  controller: FormoController
  theme?: FormoTheme
  components?: Record<string, ComponentRef>
  views?: FormoViews
  slots?: Record<string, FormoFieldSlots | ((field: FormoFieldHandle) => React.ReactNode)>
  children?: React.ReactNode
} & ViewProps) {
  const parentOptions = useFormoOptions()
  const mergedOptions = useMemo(
    () => ({
      components: { ...parentOptions.components, ...theme?.components, ...components },
      views: { ...parentOptions.views, ...theme?.views, ...views },
      slots: { ...parentOptions.slots, ...slots },
    }),
    [parentOptions, theme, components, views, slots],
  )

  const trackerRef = useRef<{
    claimed: Set<string>
    version: number
    listeners: Set<() => void>
    claim: (path: string) => () => void
    subscribe: (listener: () => void) => () => void
    getSnapshot: () => number
  } | null>(null)
  if (!trackerRef.current) {
    const claimed = new Set<string>()
    const listeners = new Set<() => void>()
    let version = 0
    const notify = () => {
      version++
      for (const l of listeners) l()
    }
    trackerRef.current = {
      claimed,
      version,
      listeners,
      claim: (path: string) => {
        if (!claimed.has(path)) {
          claimed.add(path)
          notify()
        }
        return () => {
          if (claimed.delete(path)) notify()
        }
      },
      subscribe: (listener: () => void) => {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
      getSnapshot: () => version,
    }
  }
  const claimedCtx = trackerRef.current

  return (
    <FormoOptionsContext.Provider value={mergedOptions}>
      <FormoClaimedContext.Provider value={claimedCtx}>
        <FormoContext.Provider value={controller}>
          <View {...rest}>
            <FormoFormBody form={controller}>{children}</FormoFormBody>
          </View>
        </FormoContext.Provider>
      </FormoClaimedContext.Provider>
    </FormoOptionsContext.Provider>
  )
}

function FormoFormWithDef({
  definition,
  options,
  theme,
  components,
  views,
  slots,
  children,
  ...rest
}: {
  definition: FormoDefinition
  options?: UseFormoOptions
  theme?: FormoTheme
  components?: Record<string, ComponentRef>
  views?: FormoViews
  slots?: Record<string, FormoFieldSlots | ((field: FormoFieldHandle) => React.ReactNode)>
  children?: React.ReactNode
} & ViewProps) {
  const controller = useFormo(definition, options)
  return (
    <FormoFormProviders controller={controller} theme={theme} components={components} views={views} slots={slots} {...rest}>
      {children}
    </FormoFormProviders>
  )
}

export function FormoForm({
  form,
  options,
  config,
  theme,
  components,
  views,
  slots,
  colorScheme,
  children,
  ...rest
}: FormoFormProps) {
  const systemScheme = useColorScheme()
  const scheme = colorScheme ?? (systemScheme === 'dark' ? 'dark' : 'light')

  if (!isController(form)) {
    return (
      <FormoColorSchemeContext.Provider value={scheme}>
        <FormoFormWithDef
          definition={form}
          options={config ? { ...options, config: { ...config, ...options?.config } } : options}
          theme={theme}
          components={components}
          views={views}
          slots={slots}
          {...rest}
        >
          {children}
        </FormoFormWithDef>
      </FormoColorSchemeContext.Provider>
    )
  }

  return (
    <FormoColorSchemeContext.Provider value={scheme}>
      <FormoFormProviders controller={form} theme={theme} components={components} views={views} slots={slots} {...rest}>
        {children}
      </FormoFormProviders>
    </FormoColorSchemeContext.Provider>
  )
}

const styles = StyleSheet.create({
  formError: {
    fontSize: 14,
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 14,
  },
})
