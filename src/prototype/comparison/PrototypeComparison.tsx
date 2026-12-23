// PROTOTYPE: five ways to show a Comparison, switched by ?variant= on the normal page. See README.md.
import { Workflow } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { TooltipProvider } from '@/components/ui/tooltip'
import { CanvasControls } from '@/features/canvas-controls'
import { SearchBox } from '@/features/search'
import { useEscapeShortcut } from '@/features/selection'
import { ThemeToggle, useApplyTheme } from '@/features/theme'
import { GraphCanvas, GraphProvider } from '@/graph'
import { cn } from '@/lib/utils'
import { useAppStore } from '@/store'
import { INITIAL_VIEW } from '@/store/viewSlice'
import { ChangeList } from './ChangeList'
import { dependencyKey, impactOf } from './compare'
import { affectedGroups, condense } from './condense'
import { ComparisonCard } from './ComparisonCard'
import { sampleComparison, type DataSet } from './data'
import { ImpactSummary } from './ImpactSummary'
import { PrototypeSwitcher } from './PrototypeSwitcher'
import { MarkBadge, plural } from './ui'
import { VARIANTS, type VariantKey } from './variants'
import { useComparisonView } from './viewStore'

function fromUrl(): { variant: VariantKey; dataSet: DataSet } {
  const params = new URLSearchParams(location.search)
  const data = params.get('data')
  const variant = params.get('variant')?.toUpperCase() ?? 'D'
  return {
    variant: variant in VARIANTS ? (variant as VariantKey) : 'D',
    dataSet: data === 'large' || data === 'small' ? data : 'tiny',
  }
}

export function PrototypeComparison() {
  useApplyTheme()
  useEscapeShortcut()
  const [{ variant, dataSet }, setChoice] = useState(fromUrl)
  const [picked, setPicked] = useState<string | null>(null)
  const [structureOnly, setStructureOnly] = useState(true)
  /** D: the normal graph of the "after" version, with nothing marked. */
  const [fullGraph, setFullGraph] = useState(false)
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set())
  const comparison = sampleComparison(dataSet, structureOnly)
  const hiddenCount = sampleComparison(dataSet, false).changeCount - comparison.changeCount
  const groups = useMemo(
    () => (variant === 'D' && !fullGraph ? affectedGroups(comparison) : []),
    [variant, fullGraph, comparison],
  )
  const graph = useMemo(
    () =>
      fullGraph
        ? comparison.after.graph
        : variant === 'D'
          ? condense(comparison, groups, expanded)
          : comparison.graph,
    [variant, fullGraph, comparison, groups, expanded],
  )
  const impact = useMemo(() => impactOf(comparison, picked), [comparison, picked])
  /** The entities to lay out on their own, or null for the whole graph. */
  const shown = useMemo(
    () => (variant === 'B' || picked !== null ? [...impact.entities, ...impact.context] : null),
    [variant, picked, impact],
  )

  const change = (next: { variant?: VariantKey; dataSet?: DataSet }) => {
    const choice = { variant, dataSet, ...next }
    history.replaceState(null, '', `?variant=${choice.variant}&data=${choice.dataSet}`)
    setPicked(null)
    setFullGraph(false)
    setExpanded(new Set())
    setChoice(choice)
  }

  const viewKey = JSON.stringify([variant, dataSet, structureOnly, picked, fullGraph])
  const lastView = useRef<string | null>(null)

  // Sets the graph directly, leaving the applied text alone, so nothing is saved as Local edits.
  useLayoutEffect(() => {
    useComparisonView.setState({
      view: fullGraph
        ? null
        : {
            entityMarks: new Map(comparison.changed.map((c) => [c.name, c.mark])),
            dependencyMarks: new Map(
              comparison.dependencyMarks.map((d) => [dependencyKey(d.dependency), d.mark]),
            ),
            emphasis: variant === 'A' ? impact : null,
            context:
              variant === 'D'
                ? new Set(graph.entities.map((e) => e.name).filter((n) => !impact.entities.has(n)))
                : shown === null
                  ? new Set()
                  : impact.context,
            groups: new Set(groups.map((g) => g.id)),
            fitTo: variant === 'A' || variant === 'B' ? impact.entities : null,
          },
    })
    // Expanding a group in D keeps the selection and card.
    const sameView = lastView.current === viewKey
    lastView.current = viewKey
    useAppStore.setState({
      ...(sameView ? {} : INITIAL_VIEW),
      graph,
      document: comparison.document,
      settings: comparison.after.settings,
      diagnostics: [],
      focusedIds: shown,
    })
  }, [comparison, variant, impact, shown, graph, groups, viewKey, fullGraph])

  // D: picking a collapsed group, or an entity inside one, expands it.
  useEffect(
    () =>
      useAppStore.subscribe(({ selectedId }, previous) => {
        if (selectedId === null || selectedId === previous.selectedId) return
        const group = groups.find((g) => g.id === selectedId || g.members.includes(selectedId))
        if (group) setExpanded((current) => new Set(current).add(group.id))
      }),
    [groups],
  )

  const focusedIds = useAppStore((s) => s.focusedIds)

  return (
    <GraphProvider>
      <div className="fixed inset-0 overflow-hidden bg-background text-foreground">
        <main
          aria-label="Comparison graph"
          className={cn('absolute inset-y-0 right-0', variant === 'C' ? 'left-88' : 'left-0')}
        >
          {variant === 'E' ? <ImpactSummary comparison={comparison} /> : <GraphCanvas />}
          <TooltipProvider>
            <header className="pointer-events-none absolute inset-x-0 top-4 flex flex-col items-center gap-2">
              <div className="pointer-events-auto flex items-center gap-1 rounded-full border bg-background/85 py-1.5 pr-1.5 pl-3 shadow-lg backdrop-blur-md">
                <Workflow className="size-4 text-primary" aria-hidden />
                <span className="pr-2 text-sm font-semibold">deps</span>
                {variant !== 'E' && <SearchBox />}
                <ThemeToggle />
              </div>
              <div className="pointer-events-auto flex items-center gap-3 rounded-full border bg-background/85 px-3 py-1 text-xs shadow-sm backdrop-blur-md">
                <strong className="font-semibold">
                  {plural(comparison.changeCount, 'Change')}, {comparison.affected.size} Affected
                </strong>
                {(['added', 'removed', 'altered'] as const).map((mark) => (
                  <span key={mark} className="flex items-center gap-1 capitalize">
                    <MarkBadge mark={mark} />
                    {mark}
                  </span>
                ))}
                <label className="flex cursor-pointer items-center gap-1.5 border-l pl-3">
                  <input
                    type="checkbox"
                    checked={structureOnly}
                    onChange={(event) => {
                      setStructureOnly(event.target.checked)
                      setPicked(null)
                      setExpanded(new Set())
                    }}
                  />
                  Structure only
                  {hiddenCount > 0 && (
                    <span className="text-muted-foreground">({hiddenCount} hidden)</span>
                  )}
                </label>
              </div>
              {variant === 'D' && (
                <button
                  type="button"
                  className="pointer-events-auto rounded-full border bg-background px-3 py-1 text-xs shadow-sm hover:bg-muted"
                  onClick={() => {
                    setExpanded(new Set())
                    setFullGraph(!fullGraph)
                  }}
                >
                  {fullGraph ? 'Back to the Comparison' : 'Show the full graph'}
                </button>
              )}
              {expanded.size > 0 && (
                <button
                  type="button"
                  className="pointer-events-auto rounded-full border bg-background px-3 py-1 text-xs shadow-sm hover:bg-muted"
                  onClick={() => setExpanded(new Set())}
                >
                  Collapse all
                </button>
              )}
              {focusedIds !== shown && (
                <button
                  type="button"
                  className="pointer-events-auto rounded-full border bg-background px-3 py-1 text-xs shadow-sm hover:bg-muted"
                  onClick={() => useAppStore.setState({ ...INITIAL_VIEW, focusedIds: shown })}
                >
                  {shown === null ? 'Exit Focus' : 'Back to impact only'}
                </button>
              )}
            </header>
          </TooltipProvider>
        </main>
        {variant === 'C' && (
          <ChangeList comparison={comparison} picked={picked} onPick={setPicked} />
        )}
        {variant !== 'E' && <CanvasControls />}
        <ComparisonCard comparison={comparison} groups={groups} />
        <PrototypeSwitcher variant={variant} dataSet={dataSet} onChange={change} />
      </div>
    </GraphProvider>
  )
}
