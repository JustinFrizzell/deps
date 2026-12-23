import type { Comparison } from './comparison'
import { trace } from './trace'
import type { AffectedGroup, Dependency, Graph } from './types'

/** The entities that changed Dependencies start from. They are always drawn, so never in a group. */
const upstreamEnds = ({ graph }: Comparison) =>
  new Set(graph.dependencies.filter((d) => d.mark).map((d) => d.upstream))

/**
 * The Affected entities grouped by their causes. One that a changed Dependency starts from is in no
 * group, because the condensed graph always draws it.
 */
export function affectedGroups(comparison: Comparison): AffectedGroup[] {
  const ends = upstreamEnds(comparison)
  const groups = new Map<string, AffectedGroup>()
  for (const [name, causes] of comparison.affected) {
    if (ends.has(name)) continue
    // An entity's name can't start with a space, so this is never one.
    const id = ` Affected by ${JSON.stringify(causes)}`
    const group = groups.get(id)
    if (group) group.members.push(name)
    else groups.set(id, { id, causes: [...causes], members: [name] })
  }
  return [...groups.values()]
}

/**
 * The graph a Comparison draws: the changed entities, both ends of every changed Dependency, and the
 * Affected entities. Those are collapsed into groups, except the groups whose ids are in `expanded`.
 * Links that a longer path implies are left out, but never a Change or a link from a group's cause.
 */
export function condensedGraph(
  comparison: Comparison,
  expanded: ReadonlySet<string> = new Set(),
): Graph {
  const { graph, affected } = comparison
  const collapsed = affectedGroups(comparison).filter((group) => !expanded.has(group.id))
  const groupOf = new Map(
    collapsed.flatMap((group) => group.members.map((member) => [member, group] as const)),
  )
  const changed = new Set(comparison.changed.map((c) => c.name))
  const drawn = new Set([...changed, ...upstreamEnds(comparison), ...affected.keys()])
  for (const member of groupOf.keys()) drawn.delete(member)

  const links = new LinkSet()
  for (const { id, causes } of collapsed) {
    for (const cause of causes) links.add({ upstream: cause, downstream: id }, 'always')
  }
  const upstreamSets = new Map<string, ReadonlySet<string>>()
  const isDownstreamOf = (name: string, others: readonly string[]) => {
    let upstream = upstreamSets.get(name)
    if (!upstream) upstreamSets.set(name, (upstream = trace(graph, name, 'upstream').entities))
    return others.some((other) => upstream.has(other))
  }
  for (const dependency of graph.dependencies) {
    const { upstream, downstream } = dependency
    const into = groupOf.get(downstream)
    if (into) {
      // Its causes are linked already. Of the rest, only those on the way from a cause matter, and a
      // link back into a group that leads here would make a cycle.
      if (
        drawn.has(upstream) &&
        !into.causes.includes(upstream) &&
        isDownstreamOf(upstream, into.causes) &&
        !isDownstreamOf(upstream, into.members)
      ) {
        links.add({ upstream, downstream: into.id }, 'last')
      }
    } else if (drawn.has(downstream)) {
      const from = groupOf.get(upstream)
      if (from) links.add({ upstream: from.id, downstream })
      else if (drawn.has(upstream)) links.add(dependency, dependency.mark && 'always')
    }
  }

  return {
    entities: [
      ...graph.entities
        .filter((e) => drawn.has(e.name))
        .map((e) =>
          changed.has(e.name) || affected.has(e.name) ? e : { ...e, muted: true as const },
        ),
      ...collapsed.map((group) => ({ name: group.id, group })),
    ],
    dependencies: links.condensed(),
  }
}

/**
 * How a link may be used. `always`: never left out. `last`: only as the last step of a path, because
 * it reaches some of a group's members, but perhaps not those that the group's own links start from.
 */
type LinkUse = 'always' | 'last'

class LinkSet {
  readonly #from = new Map<string, Map<string, { link: Dependency; use?: LinkUse }>>()

  add(link: Dependency, use?: LinkUse) {
    let links = this.#from.get(link.upstream)
    if (!links) this.#from.set(link.upstream, (links = new Map()))
    if (!links.has(link.downstream)) links.set(link.downstream, { link, use })
  }

  /** The links without those that a longer path implies. */
  condensed(): Dependency[] {
    // One at a time, so that two links never go because of each other.
    for (const links of this.#from.values()) {
      for (const [downstream, { link, use }] of links) {
        if (use !== 'always' && this.#hasLongerPath(link)) links.delete(downstream)
      }
    }
    return [...this.#from.values()].flatMap((links) => [...links.values()].map(({ link }) => link))
  }

  /** Paths through removed Dependencies don't count. */
  #hasLongerPath({ upstream, downstream }: Dependency): boolean {
    const seen = new Set([upstream])
    const queue = [upstream]
    for (let name = queue.pop(); name !== undefined; name = queue.pop()) {
      for (const [child, { link, use }] of this.#from.get(name) ?? []) {
        if (link.mark === 'removed' || seen.has(child)) continue
        if (child === downstream) {
          if (name !== upstream) return true
        } else if (use !== 'last') {
          seen.add(child)
          queue.push(child)
        }
      }
    }
    return false
  }
}
