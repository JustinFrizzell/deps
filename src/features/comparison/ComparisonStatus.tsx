import { Button } from '@/components/ui/button'
import { MARK_LABELS } from '@/lib/marks'
import { useAppStore } from '@/store'
import { MarkBadge } from './MarkBadge'

/**
 * The numbers of Changes and Affected entities, the switch to the full graph, the legend for the
 * marks and the button to collapse the groups, at the top left.
 */
export function ComparisonStatus() {
  const comparison = useAppStore((s) => s.comparison)
  const fullGraph = useAppStore((s) => s.fullGraph)
  const setFullGraph = useAppStore((s) => s.setFullGraph)
  const hasExpanded = useAppStore((s) => s.expandedGroups.size > 0)
  const collapseAllGroups = useAppStore((s) => s.collapseAllGroups)
  if (comparison === null) return null
  const { changeCount, affected } = comparison
  return (
    <section
      aria-label="Comparison"
      className="absolute top-20 left-4 flex w-48 flex-col gap-2 rounded-2xl border bg-background/85 px-4 py-3 text-xs shadow-lg backdrop-blur-md"
    >
      <div>
        <h2 className="text-sm font-semibold">
          {changeCount} {changeCount === 1 ? 'Change' : 'Changes'}
        </h2>
        <p className="text-muted-foreground">{affected.size} Affected</p>
      </div>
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
          <li className="flex items-center gap-2">
            <span
              aria-hidden
              className="h-3 w-4 shrink-0 rounded-full border border-muted-foreground bg-border"
            />
            Affected group
          </li>
        </ul>
      )}
      {hasExpanded && !fullGraph && (
        <Button variant="outline" size="xs" onClick={collapseAllGroups}>
          Collapse all
        </Button>
      )}
    </section>
  )
}
