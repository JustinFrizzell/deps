import { CircleAlert, TriangleAlert } from 'lucide-react'
import { useMemo } from 'react'
import { hasErrors, type Diagnostic } from '@/domain'
import { cn } from '@/lib/utils'

export interface DiagnosticListProps {
  /** The text the diagnostics refer to, for showing line and column. */
  text: string
  diagnostics: Diagnostic[]
  /** How many more diagnostics there were beyond those listed. */
  omitted: number
  onSelect(diagnostic: Diagnostic): void
}

export function DiagnosticList({ text, diagnostics, omitted, onSelect }: DiagnosticListProps) {
  const lineStarts = useMemo(() => findLineStarts(text), [text])
  if (diagnostics.length === 0) return null
  const errors = hasErrors(diagnostics)
  return (
    <ul
      aria-label="Problems"
      className={cn(
        'max-h-32 space-y-0.5 overflow-auto rounded-lg border p-1 text-xs',
        errors ? 'border-destructive/40 bg-destructive/5' : 'bg-muted/40',
      )}
    >
      {diagnostics.map((diagnostic, i) => {
        const { line, column } = position(lineStarts, diagnostic.range.offset)
        return (
          <li key={i}>
            <button
              type="button"
              onClick={() => onSelect(diagnostic)}
              className={cn(
                'flex w-full items-start gap-1.5 rounded-md px-1 py-0.5 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                diagnostic.severity === 'error'
                  ? 'text-destructive hover:bg-destructive/10'
                  : 'text-muted-foreground hover:bg-muted',
              )}
            >
              {diagnostic.severity === 'error' ? (
                <CircleAlert className="mt-px size-3.5 shrink-0" aria-label="Error" />
              ) : (
                <TriangleAlert className="mt-px size-3.5 shrink-0" aria-label="Warning" />
              )}
              <span className="flex-1">{diagnostic.message}</span>
              <span className="shrink-0 tabular-nums opacity-70">
                Line {line}, col {column}
              </span>
            </button>
          </li>
        )
      })}
      {omitted > 0 && <li className="px-1 py-0.5 text-muted-foreground">…and {omitted} more</li>}
    </ul>
  )
}

function findLineStarts(text: string): number[] {
  const starts = [0]
  for (let i = 0; i < text.length; i++) if (text[i] === '\n') starts.push(i + 1)
  return starts
}

/** 1-based line and column of an offset, by binary search over the line starts. */
function position(lineStarts: number[], offset: number) {
  let low = 0
  let high = lineStarts.length - 1
  while (low < high) {
    const mid = (low + high + 1) >> 1
    if (lineStarts[mid]! <= offset) low = mid
    else high = mid - 1
  }
  return { line: low + 1, column: offset - lineStarts[low]! + 1 }
}
