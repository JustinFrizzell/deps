import type { Graph } from './types'

/**
 * The induced subgraph containing only entities in `entityIds` and every dependency whose
 * endpoints are both in `entityIds`.
 */
export function subgraph(graph: Graph, entityIds: ReadonlySet<string>): Graph {
  return {
    entities: graph.entities.filter((entity) => entityIds.has(entity.name)),
    dependencies: graph.dependencies.filter(
      (dependency) => entityIds.has(dependency.upstream) && entityIds.has(dependency.downstream),
    ),
  }
}

/** The full graph when unfocused, or the induced subgraph of the focused entities. */
export function visibleGraph(graph: Graph, focusedIds: readonly string[] | null): Graph {
  return focusedIds === null ? graph : subgraph(graph, new Set(focusedIds))
}
