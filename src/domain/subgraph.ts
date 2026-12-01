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
