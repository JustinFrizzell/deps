import { useId, useMemo } from 'react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { affectedGroups } from '@/domain'
import { MARK_LABELS } from '@/lib/marks'
import { selectShownComparison, useAppStore } from '@/store'
import { FULL_GRAPH_BUTTON_ID, STRUCTURE_ONLY_SWITCH_ID } from './controlIds'
import { MarkBadge } from './MarkBadge'
import { changesText, fullGraphText } from './wording'

/**
 * The numbers of Changes and Affected entities, the Structure only filter, the switch to the full
 * graph, the legend for the marks and the button to collapse the groups, at the top left.
 */
export function ComparisonStatus() {
  const comparison = useAppStore((s) => s.comparison)
  const fullGraph = useAppStore((s) => s.fullGraph)
  const setFullGraph = useAppStore((s) => s.setFullGraph)
  const shown = useAppStore(selectShownComparison)
  const structureOnly = useAppStore((s) => s.structureOnly)
  const setStructureOnly = useAppStore((s) => s.setStructureOnly)
  // Not every id in it: the filter can hide a group that was expanded.
  const expandedGroups = useAppStore((s) => s.expandedGroups)
  const hasExpanded = useMemo(
    () => shown !== null && affectedGroups(shown).some(({ id }) => expandedGroups.has(id)),
    [shown, expandedGroups],
  )
  const hiddenId = useId()
  const collapseAllGroups = useAppStore((s) => s.collapseAllGroups)
  if (comparison === null || shown === null) return null
  // Without any, there is nothing to filter. ComparisonMessage says so.
  const hasChanges = comparison.changeCount > 0
  return (
    <section
      aria-label="Comparison"
      className="absolute top-20 left-4 flex w-48 flex-col gap-2 rounded-2xl border bg-background/85 px-4 py-3 text-xs shadow-lg backdrop-blur-md"
    >
      <div>
        <h2 className="text-sm font-semibold">{changesText(shown.changeCount)}</h2>
        {hasChanges && <p className="text-muted-foreground">{shown.affected.size} Affected</p>}
      </div>
      {hasChanges && (
        <div>
          <label className="flex cursor-pointer items-center justify-between gap-2 font-medium">
            Structure only
            <Switch
              id={STRUCTURE_ONLY_SWITCH_ID}
              size="sm"
              checked={structureOnly}
              onCheckedChange={setStructureOnly}
              aria-describedby={structureOnly ? hiddenId : undefined}
            />
          </label>
          {structureOnly && (
            <p id={hiddenId} className="text-muted-foreground">
              {changesText(comparison.changeCount - shown.changeCount)} hidden
            </p>
          )}
        </div>
      )}
      {/* Above the legend, so that it stays put when the legend goes. */}
      <Button
        id={FULL_GRAPH_BUTTON_ID}
        variant="outline"
        size="xs"
        onClick={() => setFullGraph(!fullGraph)}
      >
        {fullGraph ? 'Back to the Comparison' : 'Show the full graph'}
      </Button>
      {fullGraph ? (
        <p className="text-muted-foreground">{fullGraphText(comparison.after.graph)}</p>
      ) : (
        shown.changeCount > 0 && (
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
        )
      )}
      {hasExpanded && !fullGraph && (
        <Button variant="outline" size="xs" onClick={collapseAllGroups}>
          Collapse all
        </Button>
      )}
    </section>
  )
}
