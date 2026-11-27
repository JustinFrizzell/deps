import type { Diagnostic } from './types'

/** Whether any diagnostic is a Validation error, which blocks Applying. Warnings don't. */
export function hasErrors(diagnostics: Diagnostic[]): boolean {
  return diagnostics.some((d) => d.severity === 'error')
}
