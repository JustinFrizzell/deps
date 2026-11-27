import { matchEntities, trace, type Dependency, type Graph, type TraceMode } from '@/domain'
import type { Core } from './cytoscape'
import { edgeId } from './elements'

/** What the highlight effect draws on top of the plain graph. */
export interface Highlight {
  selectedId: string | null
  /** Entities and dependencies kept at full colour; everything else is faded. Null fades nothing. */
  emphasis: { entities: ReadonlySet<string>; dependencies: readonly Dependency[] } | null
  /** Dependencies drawn wider in the ring colour. */
  traced: readonly Dependency[]
  /** Search matches, bordered in the ring colour. */
  matched: ReadonlySet<string>
}

const NONE: ReadonlySet<string> = new Set()

export function highlightFor(
  graph: Graph,
  selectedId: string | null,
  traceMode: TraceMode | null,
  searchQuery: string,
): Highlight {
  // While a query is present, search highlighting overrides any trace.
  if (searchQuery.trim() !== '') {
    const entities = new Set(matchEntities(graph, searchQuery))
    return { selectedId, emphasis: { entities, dependencies: [] }, traced: [], matched: entities }
  }
  if (selectedId === null || traceMode === null) {
    return { selectedId, emphasis: null, traced: [], matched: NONE }
  }
  const result = trace(graph, selectedId, traceMode)
  return { selectedId, emphasis: result, traced: result.dependencies, matched: NONE }
}

const CLASSES = 'selected faded traced matched'

export function applyHighlight(cy: Core, { selectedId, emphasis, traced, matched }: Highlight) {
  cy.batch(() => {
    cy.elements().removeClass(CLASSES)
    if (emphasis) {
      const kept = new Set([
        ...emphasis.entities,
        ...emphasis.dependencies.map((d) => edgeId(d.upstream, d.downstream)),
      ])
      cy.elements()
        .filter((element) => !kept.has(element.id()))
        .addClass('faded')
    }
    for (const d of traced) cy.$id(edgeId(d.upstream, d.downstream)).addClass('traced')
    for (const id of matched) cy.$id(id).addClass('matched')
    if (selectedId !== null) cy.$id(selectedId).addClass('selected')
  })
}
