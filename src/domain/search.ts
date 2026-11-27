import type { Graph } from './types'

/**
 * The names of the entities whose full name contains the query, ignoring case and surrounding
 * whitespace, in graph order (documented entities, then Undocumented ones). A blank query
 * matches nothing.
 */
export function matchEntities(graph: Graph, query: string): string[] {
  const needle = query.trim().toLowerCase()
  if (needle === '') return []
  return graph.entities
    .map((entity) => entity.name)
    .filter((name) => name.toLowerCase().includes(needle))
}
