import type { ComparedVersion } from './comparison'
import type { Graph } from './types'

interface Links {
  upstream: string[]
  downstream: string[]
}

function linksOf(graph: Graph): Map<string, Links> {
  const links = new Map<string, Links>(
    graph.entities.map(({ name }) => [name, { upstream: [], downstream: [] }]),
  )
  for (const { upstream, downstream } of graph.dependencies) {
    links.get(downstream)?.upstream.push(upstream)
    links.get(upstream)?.downstream.push(downstream)
  }
  return links
}

/** The documented entities that the other version doesn't have. */
function onlyIn(graph: Graph, other: Graph): Set<string> {
  const others = new Set(other.entities.map((e) => e.name))
  return new Set(
    graph.entities.filter((e) => !e.undocumented && !others.has(e.name)).map((e) => e.name),
  )
}

/**
 * Pairs each removed entity with the only added one that could be it, as old name to new. Linked
 * entities may all be renamed at once, so names alone can't say whether two entities have the same
 * links. Instead, all candidates start with the same label and any other entity with its name. Each
 * candidate's label then takes in those of its neighbours, until no more candidates are told apart.
 */
function onlyMatches(
  removed: { names: Set<string>; links: Map<string, Links> },
  added: { names: Set<string>; links: Map<string, Links> },
): Map<string, string> {
  const versions = [removed, added].map(({ names, links }) => ({
    links,
    labels: new Map([...names].map((name) => [name, 0])),
  }))
  let count = 0
  for (;;) {
    const ids = new Map<string, number>()
    const next = versions.map(({ links, labels }) => {
      const labelsOf = (names: string[]) =>
        names.map((name) => JSON.stringify(labels.get(name) ?? name)).sort()
      return new Map(
        [...labels].map(([name, label]) => {
          const { upstream, downstream } = links.get(name)!
          const key = JSON.stringify([label, labelsOf(upstream), labelsOf(downstream)])
          if (!ids.has(key)) ids.set(key, ids.size)
          return [name, ids.get(key)!]
        }),
      )
    })
    versions.forEach((version, i) => (version.labels = next[i]!))
    if (ids.size === count) break
    count = ids.size
  }

  const byLabel = ({ labels }: { labels: Map<string, number> }) => {
    const names = new Map<number, string[]>()
    for (const [name, label] of labels) names.set(label, [...(names.get(label) ?? []), name])
    return names
  }
  const news = byLabel(versions[1]!)
  return new Map(
    [...byLabel(versions[0]!)].flatMap(([label, from]) => {
      const to = news.get(label) ?? []
      return from.length === 1 && to.length === 1 ? [[from[0]!, to[0]!] as const] : []
    }),
  )
}

/**
 * The Likely renamed entities, as old name to new. Each pair has exactly the same dependencies and
 * dependents, given the other renames, and nothing else could be its match.
 */
export function likelyRenames(before: Graph, after: Graph): Map<string, string> {
  const removed = { names: onlyIn(before, after), links: linksOf(before) }
  const added = { names: onlyIn(after, before), links: linksOf(after) }
  const renames = onlyMatches(removed, added)

  // A pair whose neighbour has no match of its own doesn't have the same links after all.
  const sameNames = (from: string[], to: string[]) => {
    const names = new Set(to)
    return (
      from.length === to.length &&
      from.every((name) => names.has(removed.names.has(name) ? (renames.get(name) ?? '') : name))
    )
  }
  for (let size = -1; size !== renames.size;) {
    size = renames.size
    for (const [from, to] of renames) {
      const [was, is] = [removed.links.get(from)!, added.links.get(to)!]
      if (!sameNames(was.upstream, is.upstream) || !sameNames(was.downstream, is.downstream)) {
        renames.delete(from)
      }
    }
  }

  // Renames that only link to each other have nothing in common with the "after" version.
  const anchored = new Set<string>()
  const neighbours = (name: string) => {
    const { upstream, downstream } = removed.links.get(name)!
    return [...upstream, ...downstream]
  }
  const queue = [...renames.keys()].filter((name) =>
    neighbours(name).some((other) => !renames.has(other)),
  )
  for (let name = queue.pop(); name !== undefined; name = queue.pop()) {
    if (anchored.has(name)) continue
    anchored.add(name)
    queue.push(...neighbours(name).filter((other) => renames.has(other)))
  }
  return new Map([...renames].filter(([from]) => anchored.has(from)))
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
