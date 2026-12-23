import type { ComparedVersion } from './comparison'
import type { Graph } from './types'

/**
 * The documented entities that the other version doesn't have, by what they link to: the names of
 * their dependencies and dependents. Those with no links are left out.
 */
function onlyInByLinks(graph: Graph, other: Graph): Map<string, string[]> {
  const others = new Set(other.entities.map((e) => e.name))
  const links = new Map(
    graph.entities
      .filter((e) => !e.undocumented && !others.has(e.name))
      .map(({ name }) => [name, { upstream: [] as string[], downstream: [] as string[] }]),
  )
  for (const { upstream, downstream } of graph.dependencies) {
    links.get(downstream)?.upstream.push(upstream)
    links.get(upstream)?.downstream.push(downstream)
  }
  const byLinks = new Map<string, string[]>()
  for (const [name, { upstream, downstream }] of links) {
    if (upstream.length + downstream.length === 0) continue
    const key = JSON.stringify([upstream.sort(), downstream.sort()])
    byLinks.set(key, [...(byLinks.get(key) ?? []), name])
  }
  return byLinks
}

/**
 * The Likely renamed entities, as old name to new: each removed entity with the only added one that
 * has exactly the same dependencies and dependents, if no other removed one has them too.
 */
export function likelyRenames(before: Graph, after: Graph): Map<string, string> {
  const added = onlyInByLinks(after, before)
  return new Map(
    [...onlyInByLinks(before, after)].flatMap(([links, from]) => {
      const to = added.get(links) ?? []
      return from.length === 1 && to.length === 1 ? [[from[0]!, to[0]!] as const] : []
    }),
  )
}

/** The version as if it already used the new names. */
export function withNewNames(
  version: ComparedVersion,
  renames: ReadonlyMap<string, string>,
): ComparedVersion {
  if (renames.size === 0) return version
  const { document, graph } = version
  const rename = (name: string) => renames.get(name) ?? name
  return {
    document: document && {
      ...document,
      entities: document.entities.map((entity) => ({
        ...entity,
        name: rename(entity.name),
        dependencies: entity.dependencies.map(rename),
      })),
    },
    graph: {
      entities: graph.entities.map((entity) => ({ ...entity, name: rename(entity.name) })),
      dependencies: graph.dependencies.map((dependency) => ({
        ...dependency,
        upstream: rename(dependency.upstream),
        downstream: rename(dependency.downstream),
      })),
    },
  }
}
