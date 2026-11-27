import { CircleAlert, TriangleAlert } from 'lucide-react'
import type { Diagnostic } from '@/domain'

export function DiagnosticList({ diagnostics }: { diagnostics: Diagnostic[] }) {
  if (diagnostics.length === 0) return null
  return (
    <ul
      aria-label="Validation errors"
      className="max-h-32 space-y-1 overflow-auto rounded-lg border border-destructive/40 bg-destructive/5 p-2 text-xs"
    >
      {diagnostics.map((diagnostic, i) => (
        <li
          key={i}
          className={
            diagnostic.severity === 'error'
              ? 'flex items-start gap-1.5 text-destructive'
              : 'flex items-start gap-1.5 text-muted-foreground'
          }
        >
          {diagnostic.severity === 'error' ? (
            <CircleAlert className="mt-px size-3.5 shrink-0" aria-label="Error" />
          ) : (
            <TriangleAlert className="mt-px size-3.5 shrink-0" aria-label="Warning" />
          )}
          {diagnostic.message}
        </li>
      ))}
    </ul>
  )
}
