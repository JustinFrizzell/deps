// PROTOTYPE: variant D's graph. Changed entities, with Affected ones collapsed into groups.
import type { Dependency, Graph } from '@/domain'
import { dependencyKey, impactOf, type Comparison } from './compare'

export interface AffectedGroup {
  /** The drawn node's name. Ends in ".N Affected", so its Display name is the count. */
  id: string
  /** The changed entities that reach the members without passing through another changed one. */
  causes: string[]
  members: string[]
}

export function affectedGroups(comparison: Comparison): AffectedGroup[] {
  const { changed, affected, graph } = comparison
  const next = new Map<string, string[]>()
  for (const { upstream, downstream } of graph.dependencies) {
    next.set(upstream, [...(next.get(upstream) ?? []), downstream])
  }
  const causes = new Map<string, string[]>()
  for (const root of changed) {
    if (root.affected.size === 0) continue
    const seen = new Set<string>()
    const queue = [root.name]
    for (let name = queue.pop(); name !== undefined; name = queue.pop()) {
      for (const child of next.get(name) ?? []) {
        if (seen.has(child) || !affected.has(child) || !root.affected.has(child)) continue
        seen.add(child)
        queue.push(child)
        causes.set(child, [...(causes.get(child) ?? []), root.name])
      }
    }
  }
  const groups = new Map<string, { causes: string[]; members: string[] }>()
  for (const [name, names] of causes) {
    const key = JSON.stringify(names)
    const group = groups.get(key) ?? { causes: names, members: [] }
    group.members.push(name)
    groups.set(key, group)
  }
  return [...groups.values()].map((group, i) => ({
    ...group,
    id: `affected-${i}.${group.members.length} Affected`,
  }))
}

export function condense(
  comparison: Comparison,
  groups: AffectedGroup[],
  expanded: ReadonlySet<string>,
): Graph {
  const collapsed = groups.filter((g) => !expanded.has(g.id))
  const groupOf = new Map(collapsed.flatMap((g) => g.members.map((m) => [m, g.id] as const)))
  const groupIds = new Set(collapsed.map((g) => g.id))
  const { entities, dependencies } = impactOf(comparison, null)

  const marked = new Set(comparison.dependencyMarks.map((d) => dependencyKey(d.dependency)))
  const removed = new Set(
    comparison.dependencyMarks
      .filter((d) => d.mark === 'removed')
      .map((d) => dependencyKey(d.dependency)),
  )
  const edges = new Map<string, Dependency>()
  const addEdge = (upstream: string, downstream: string) => {
    const edge = { upstream, downstream }
    if (upstream !== downstream) edges.set(dependencyKey(edge), edge)
  }
  for (const { upstream, downstream } of dependencies) {
    const to = groupOf.get(downstream) ?? downstream
    // Links into a group come from its causes, below.
    if (!groupIds.has(to)) addEdge(groupOf.get(upstream) ?? upstream, to)
  }
  for (const group of collapsed) for (const cause of group.causes) addEdge(cause, group.id)

  // Drop links that a longer path already implies, but never a Change.
  const children = new Map<string, Set<string>>()
  for (const [key, { upstream, downstream }] of edges) {
    if (removed.has(key)) continue
    children.set(upstream, (children.get(upstream) ?? new Set()).add(downstream))
  }
  const hasLongerPath = ({ upstream, downstream }: Dependency) => {
    const seen = new Set([upstream])
    const queue = [...(children.get(upstream) ?? [])].filter((n) => n !== downstream)
    for (let name = queue.pop(); name !== undefined; name = queue.pop()) {
      if (name === downstream) return true
      if (seen.has(name)) continue
      seen.add(name)
      queue.push(...(children.get(name) ?? []))
    }
    return false
  }
  for (const [key, edge] of edges) {
    if (marked.has(key) || !hasLongerPath(edge)) continue
    edges.delete(key)
    children.get(edge.upstream)?.delete(edge.downstream)
  }

  // The far ends of changed Dependencies are drawn too, even when unchanged themselves.
  const names = new Set([...entities].map((name) => groupOf.get(name) ?? name))
  for (const { upstream, downstream } of edges.values()) names.add(upstream).add(downstream)
  return {
    entities: [
      ...comparison.graph.entities.filter((e) => names.has(e.name)),
      ...collapsed.map((g) => ({ name: g.id })),
    ],
    dependencies: [...edges.values()],
  }
}
