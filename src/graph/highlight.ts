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
}

export function highlightFor(
  graph: Graph,
  selectedId: string | null,
  traceMode: TraceMode | null,
  searchQuery: string,
): Highlight {
  // While a query is present, search highlighting overrides any trace.
  if (searchQuery.trim() !== '') {
    const entities = new Set(matchEntities(graph, searchQuery))
    return { selectedId, emphasis: { entities, dependencies: [] }, traced: [] }
  }
  if (selectedId === null || traceMode === null) {
    return { selectedId, emphasis: null, traced: [] }
  }
  const result = trace(graph, selectedId, traceMode)
  return { selectedId, emphasis: result, traced: result.dependencies }
}

const CLASSES = 'selected faded traced'

export function applyHighlight(cy: Core, { selectedId, emphasis, traced }: Highlight) {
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
    if (selectedId !== null) cy.$id(selectedId).addClass('selected')
  })
}
