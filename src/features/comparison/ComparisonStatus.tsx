import { Button } from '@/components/ui/button'
import { MARK_LABELS } from '@/lib/marks'
import { useAppStore } from '@/store'
import { MarkBadge } from './MarkBadge'

/**
 * The total number of Changes, the switch to the full graph and the legend for the marks, at the
 * top left.
 */
export function ComparisonStatus() {
  const comparison = useAppStore((s) => s.comparison)
  const fullGraph = useAppStore((s) => s.fullGraph)
  const setFullGraph = useAppStore((s) => s.setFullGraph)
  if (comparison === null) return null
  const { changeCount } = comparison
  return (
    <section
      aria-label="Comparison"
      className="absolute top-20 left-4 flex w-48 flex-col gap-2 rounded-2xl border bg-background/85 px-4 py-3 text-xs shadow-lg backdrop-blur-md"
    >
      <h2 className="text-sm font-semibold">
        {changeCount} {changeCount === 1 ? 'Change' : 'Changes'}
      </h2>
      {/* Above the legend, so that it stays put when the legend goes. */}
      <Button variant="outline" size="xs" onClick={() => setFullGraph(!fullGraph)}>
        {fullGraph ? 'Back to the Comparison' : 'Show the full graph'}
      </Button>
      {fullGraph ? (
        <p className="text-muted-foreground">Showing all of the “after” version, without marks.</p>
      ) : (
        <ul aria-label="Legend" className="flex flex-col gap-1.5">
          {(['added', 'removed', 'altered'] as const).map((mark) => (
            <li key={mark} className="flex items-center gap-2">
              <MarkBadge mark={mark} />
              {MARK_LABELS[mark]}
            </li>
          ))}
          <li className="flex items-center gap-2 text-muted-foreground">
            <span aria-hidden className="size-4 shrink-0 rounded-sm border bg-background" />
            Unchanged
          </li>
        </ul>
      )}
    </section>
  )
}
