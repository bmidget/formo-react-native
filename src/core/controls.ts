import type { ComponentRef, ControlModel, FormoControl, FormoFieldHandle } from '../types'

export interface ControlInput {
  component: ComponentRef
  /** Props computed from the field's state — the field's own `props` win over them */
  props?: (field: FormoFieldHandle) => Record<string, unknown>
  model?: ControlModel
}

/**
 * Wrap any React Native component as a Formo control with its prop/event contract:
 *
 * ```tsx
 * <FormoProvider
 *   components={{
 *     rating: defineControl({
 *       component: StarRating,
 *       props: (field) => ({ disabled: field.disabled }),
 *     }),
 *     slider: defineControl({
 *       component: Slider,
 *       model: { prop: 'value', event: 'onValueChange' },
 *     }),
 *   }}
 * >
 * ```
 */
export function defineControl(input: ControlInput): FormoControl {
  return { ...input, __formoControl: true as const }
}

export function isControl(value: unknown): value is FormoControl {
  return !!value && typeof value === 'object' && (value as FormoControl).__formoControl === true
}
