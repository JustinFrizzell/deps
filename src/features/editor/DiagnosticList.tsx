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
  /** Makes each problem a button. Without it, they are only listed. */
  onSelect?(diagnostic: Diagnostic): void
  className?: string
}

export function DiagnosticList({
  text,
  diagnostics,
  omitted,
  onSelect,
  className,
}: DiagnosticListProps) {
  const lineStarts = useMemo(() => findLineStarts(text), [text])
  if (diagnostics.length === 0) return null
  const errors = hasErrors(diagnostics)
  return (
    <ul
      aria-label="Problems"
      // Without buttons, only this lets the keyboard scroll it.
      tabIndex={onSelect ? undefined : 0}
      className={cn(
        'max-h-32 space-y-0.5 overflow-auto rounded-lg border p-1 text-xs focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
        errors ? 'border-destructive/40 bg-destructive/5' : 'bg-muted/40',
        className,
      )}
    >
      {diagnostics.map((diagnostic, i) => {
        const { line, column } = position(lineStarts, diagnostic.range.offset)
        const error = diagnostic.severity === 'error'
        const Icon = error ? CircleAlert : TriangleAlert
        const content = (
          <>
            <Icon className="mt-px size-3.5 shrink-0" aria-label={error ? 'Error' : 'Warning'} />
            <span className="min-w-0 flex-1 wrap-anywhere">{diagnostic.message}</span>
            <span className="shrink-0 tabular-nums opacity-70">
              Line {line}, col {column}
            </span>
          </>
        )
        const itemClass = cn(
          'flex w-full items-start gap-1.5 rounded-md px-1 py-0.5 text-left',
          error ? 'text-destructive' : 'text-muted-foreground',
        )
        if (!onSelect) {
          return (
            <li key={i} className={itemClass}>
              {content}
            </li>
          )
        }
        return (
          <li key={i}>
            <button
              type="button"
              onClick={() => onSelect(diagnostic)}
              className={cn(
                itemClass,
                'focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                error ? 'hover:bg-destructive/10' : 'hover:bg-muted',
              )}
            >
              {content}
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
