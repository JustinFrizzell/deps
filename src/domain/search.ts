import { DEFAULT_FILE_EXTENSIONS, displayName } from './displayName'
import { entityNames } from './subgraph'
import type { Graph } from './types'

/** The names that the graph's Likely renamed entities had, by their new names. */
export const oldNames = (graph: Graph): ReadonlyMap<string, string> =>
  new Map(
    graph.entities.flatMap(({ name, renamedFrom }) =>
      renamedFrom === undefined ? [] : [[name, renamedFrom] as const],
    ),
  )

/**
 * The names of the entities whose full name contains the query, ignoring case and surrounding
 * whitespace, in graph order (documented entities, then Undocumented ones, then those inside
 * collapsed groups). A Likely renamed entity also matches by its old name. A blank query matches
 * nothing.
 */
export function matchEntities(graph: Graph, query: string): string[] {
  const needle = query.trim().toLowerCase()
  if (needle === '') return []
  const old = oldNames(graph)
  return entityNames(graph).filter((name) =>
    [name, old.get(name)].some((text) => text?.toLowerCase().includes(needle)),
  )
}

/**
 * All entity names in the graph, sorted alphabetically by Display name (ignoring case), with
 * the full name as a tiebreaker.
 */
export function listEntitiesByDisplayName(
  graph: Graph,
  fileExtensions: readonly string[] = DEFAULT_FILE_EXTENSIONS,
): string[] {
  return entityNames(graph)
    .map((name) => ({ name, display: displayName(name, fileExtensions).displayName }))
    .sort(
      (a, b) =>
        a.display.localeCompare(b.display, undefined, { sensitivity: 'base' }) ||
        a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
    )
    .map((entry) => entry.name)
}
