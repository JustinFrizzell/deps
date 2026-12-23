import { matchEntities } from './search'
import { trace, type TraceMode } from './trace'
import type { Dependency, Graph } from './types'

/** What the highlight layer draws on top of the plain graph. */
export interface Highlight {
  selectedId: string | null
  /** Entities and dependencies kept at full colour; everything else is faded. Null fades nothing. */
  emphasis: { entities: ReadonlySet<string>; dependencies: readonly Dependency[] } | null
  /** Dependencies drawn wider in the ring colour. */
  traced: readonly Dependency[]
  /** Search matches, and groups with matches inside, bordered in the ring colour. */
  matched: ReadonlySet<string>
}

export interface HighlightInput {
  selectedId: string | null
  traceMode: TraceMode | null
  searchQuery: string
}

const NONE: ReadonlySet<string> = new Set()

export function highlightFor(
  graph: Graph,
  { selectedId, traceMode, searchQuery }: HighlightInput,
): Highlight {
  // While a query is present, search highlighting overrides any trace.
  if (searchQuery.trim() !== '') {
    const matches = new Set(matchEntities(graph, searchQuery))
    const entities = new Set(
      graph.entities
        .filter(({ name, group }) => (group?.members ?? [name]).some((n) => matches.has(n)))
        .map((entity) => entity.name),
    )
    return { selectedId, emphasis: { entities, dependencies: [] }, traced: [], matched: entities }
  }
  if (selectedId === null || traceMode === null) {
    return { selectedId, emphasis: null, traced: [], matched: NONE }
  }
  const result = trace(graph, selectedId, traceMode)
  return { selectedId, emphasis: result, traced: result.dependencies, matched: NONE }
}
