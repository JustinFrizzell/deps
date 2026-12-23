import type { Dependency, Graph } from './types'

/** Which way a trace follows dependencies from the Selected entity. */
export type TraceMode = 'upstream' | 'downstream' | 'both-directions' | 'all-connected'

export interface TraceResult {
  /** The entity itself plus the entities matching the trace mode. Empty if it isn't in the graph. */
  entities: Set<string>
  /** The dependencies traced by the mode. */
  dependencies: Dependency[]
}

type Adjacency = ReadonlyMap<string, readonly string[]>

/** The names in `starts`, and every one that `next` leads to from them. */
export function reach(starts: readonly string[], next: Adjacency): Set<string> {
  const seen = new Set(starts)
  const queue = [...starts]
  for (let name = queue.pop(); name !== undefined; name = queue.pop()) {
    for (const neighbour of next.get(name) ?? []) {
      if (!seen.has(neighbour)) {
        seen.add(neighbour)
        queue.push(neighbour)
      }
    }
  }
  return seen
}

function addEdge(map: Map<string, string[]>, from: string, to: string) {
  const list = map.get(from)
  if (list) list.push(to)
  else map.set(from, [to])
}

/** Either end of a Dependency. */
type End = 'upstream' | 'downstream'

/** The entities at the `to` end of each entity's Dependencies, by the entity at the `from` end. */
export function adjacency(graph: Graph, from: End, to: End): Adjacency {
  const map = new Map<string, string[]>()
  for (const dependency of graph.dependencies) addEdge(map, dependency[from], dependency[to])
  return map
}

function undirectedAdjacency(graph: Graph) {
  const map = new Map<string, string[]>()
  for (const { upstream, downstream } of graph.dependencies) {
    addEdge(map, upstream, downstream)
    addEdge(map, downstream, upstream)
  }
  return map
}

/** The entity's lineage, transitive all the way, for the given trace mode. */
export function trace(graph: Graph, name: string, mode: TraceMode): TraceResult {
  if (!graph.entities.some((entity) => entity.name === name)) {
    return { entities: new Set(), dependencies: [] }
  }
  if (mode === 'all-connected') {
    const entities = reach([name], undirectedAdjacency(graph))
    return {
      entities,
      dependencies: graph.dependencies.filter(
        (d) => entities.has(d.upstream) && entities.has(d.downstream),
      ),
    }
  }
  const empty = new Set<string>()
  const upstream =
    mode === 'downstream' ? empty : reach([name], adjacency(graph, 'downstream', 'upstream'))
  const downstream =
    mode === 'upstream' ? empty : reach([name], adjacency(graph, 'upstream', 'downstream'))
  // Both ends on the same side: an edge from an upstream entity straight to a downstream one bypasses it.
  const within = (side: Set<string>, { upstream: u, downstream: d }: Dependency) =>
    side.has(u) && side.has(d)
  return {
    entities: new Set([name, ...upstream, ...downstream]),
    dependencies: graph.dependencies.filter((d) => within(upstream, d) || within(downstream, d)),
  }
}
