import React from 'react'
import { StyleSheet, Text, useColorScheme, View, type ViewProps } from 'react-native'
import type { FormoConfig, FormoController, FormoDefinition } from '../types'
import { useFormo, type UseFormoOptions } from '../hooks/useFormo'
import { useFormoFields, useFormoState } from '../hooks/subscriptions'
import { FormoColorSchemeContext, FormoContext, useFormoColorScheme } from './FormoContext'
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
  colorScheme?: 'light' | 'dark'
  children?: React.ReactNode
}

function isController(value: FormoDefinition | FormoController): value is FormoController {
  return typeof (value as FormoController)?.validate === 'function' && typeof (value as FormoController)?.submit === 'function'
}

/** The form's own error (`errors['']`), then every field, subform and blueprint — or your children */
function FormoFormBody({ form, children }: { form: FormoController; children?: React.ReactNode }) {
  const colors = palette[useFormoColorScheme()]
  // Subscribed to the form's own error and its top-level structure — never to values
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

function FormoFormWithDef({
  definition,
  options,
  children,
  ...rest
}: {
  definition: FormoDefinition
  options?: UseFormoOptions
  children?: React.ReactNode
} & ViewProps) {
  const controller = useFormo(definition, options)
  return (
    <FormoContext.Provider value={controller}>
      <View {...rest}>
        <FormoFormBody form={controller}>{children}</FormoFormBody>
      </View>
    </FormoContext.Provider>
  )
}

export function FormoForm({ form, options, config, colorScheme, children, ...rest }: FormoFormProps) {
  const systemScheme = useColorScheme()
  const scheme = colorScheme ?? (systemScheme === 'dark' ? 'dark' : 'light')

  if (!isController(form)) {
    return (
      <FormoColorSchemeContext.Provider value={scheme}>
        <FormoFormWithDef definition={form} options={config ? { ...options, config: { ...config, ...options?.config } } : options} {...rest}>
          {children}
        </FormoFormWithDef>
      </FormoColorSchemeContext.Provider>
    )
  }

  return (
    <FormoColorSchemeContext.Provider value={scheme}>
      <FormoContext.Provider value={form}>
        <View {...rest}>
          <FormoFormBody form={form}>{children}</FormoFormBody>
        </View>
      </FormoContext.Provider>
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
