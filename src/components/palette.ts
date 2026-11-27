/**
 * Internal color tokens shared by the built-in controls (light / dark), matching
 * FormoInput and FormoButton — until formo-vue's views & theme system is ported.
 */
export const palette = {
  light: {
    text: '#111827',
    muted: '#6b7280',
    placeholder: '#9ca3af',
    border: '#d1d5db',
    surface: '#ffffff',
    subtle: '#f9fafb',
    subtleBorder: '#e5e7eb',
    accent: '#111827',
    onAccent: '#ffffff',
    invalid: '#ef4444',
    danger: '#dc2626',
    success: '#047857',
    backdrop: 'rgba(17, 24, 39, 0.45)',
  },
  dark: {
    text: '#f9fafb',
    muted: '#9ca3af',
    placeholder: '#6b7280',
    border: '#374151',
    surface: '#111827',
    subtle: '#1f2937',
    subtleBorder: '#374151',
    accent: '#f9fafb',
    onAccent: '#111827',
    invalid: '#f87171',
    danger: '#f87171',
    success: '#34d399',
    backdrop: 'rgba(0, 0, 0, 0.6)',
  },
} as const

export type Palette = (typeof palette)['light' | 'dark']
