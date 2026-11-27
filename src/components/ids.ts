import type { FormoHandle } from '../types'
import { toId } from '../core/utils'

/**
 * Test ids of the built-in components, like formo-vue's element ids:
 * `{form alias}-{path}` (`formo-phones-0-number`), plus a suffix for a field's
 * parts (`-error`, `-checklist`, `-group`, `-option-2`, `-row`, `-remove`, `-add`).
 * Handy for e2e tests (Detox, Maestro, Playwright on react-native-web).
 */
export function formoTestID(field: Pick<FormoHandle, 'form' | 'path'>, suffix?: string): string {
  const id = toId(field.form.root.alias, field.path)
  return suffix ? `${id}-${suffix}` : id
}
