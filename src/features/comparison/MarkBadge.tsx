import type { Mark } from '@/domain'
import { MARK_SYMBOLS } from '@/lib/marks'

/** A mark's symbol on its colour, as on the graph. Always shown beside text that says the same. */
export function MarkBadge({ mark }: { mark: Mark }) {
  return (
    <span
      aria-hidden
      style={{ backgroundColor: `var(--mark-${mark})`, color: `var(--mark-${mark}-symbol)` }}
      className="flex size-4 shrink-0 items-center justify-center rounded-sm text-sm leading-none font-bold"
    >
      {MARK_SYMBOLS[mark]}
    </span>
  )
}
