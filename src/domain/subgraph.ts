import type { AffectedGroup, Graph } from './types'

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

/** The names of all the graph's entities, including those inside its collapsed groups. */
export function entityNames(graph: Graph): string[] {
  return graph.entities.flatMap(({ name, group }) => group?.members ?? [name])
}

/** The full graph when unfocused, or the induced subgraph of the focused entities. */
export function visibleGraph(graph: Graph, focusedIds: readonly string[] | null): Graph {
  return focusedIds === null ? graph : subgraph(graph, new Set(focusedIds))
}

function sameMembers(a: AffectedGroup | undefined, b: AffectedGroup | undefined): boolean {
  if (!a || !b) return a === b
  return (
    a.members.length === b.members.length && a.members.every((name, i) => name === b.members[i])
  )
}

/**
 * Whether two graphs draw identically: the same entities and dependencies in the same order.
 * Descriptions are not drawn, so they are ignored. Order counts because layout depends on it.
 */
export function drawsSame(a: Graph, b: Graph): boolean {
  if (a === b) return true
  return (
    a.entities.length === b.entities.length &&
    a.dependencies.length === b.dependencies.length &&
    a.entities.every((entity, i) => {
      const other = b.entities[i]!
      return (
        entity.name === other.name &&
        entity.undocumented === other.undocumented &&
        entity.mark === other.mark &&
        entity.muted === other.muted &&
        sameMembers(entity.group, other.group)
      )
    }) &&
    a.dependencies.every((dependency, i) => {
      const other = b.dependencies[i]!
      return (
        dependency.upstream === other.upstream &&
        dependency.downstream === other.downstream &&
        dependency.mark === other.mark
      )
    })
  )
}
