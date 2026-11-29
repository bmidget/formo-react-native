import type { ComponentRef, FormoTheme, FormoViews } from '../types'

export interface ThemeInput {
  views?: FormoViews
  components?: Record<string, ComponentRef>
}

/**
 * Bundle custom view components and control overrides into a reusable theme
 * (the React Native equivalent of `formo-vue`'s `defineTheme()`).
 *
 * ```tsx
 * const cardTheme = defineTheme({
 *   views: { field: CardFieldView },
 *   components: { switch: MySwitch },
 * })
 *
 * <FormoForm form={form} theme={cardTheme} />
 * ```
 */
export function defineTheme(input: ThemeInput): FormoTheme {
  return {
    views: input.views ?? {},
    components: input.components ?? {},
    __formoTheme: true as const,
  }
}
