import type { Dependency, Graph, LoadResult, Mark } from './types'

/** One version of the Document in a Comparison. */
export type ComparedVersion = Pick<LoadResult, 'document' | 'graph'>

export type Change =
  | { type: 'entity'; mark: 'added' | 'removed' }
  | { type: 'dependency'; mark: 'added' | 'removed'; upstream: string }

/** An entity with at least one Change. A Dependency's Change belongs to its downstream end. */
export interface ChangedEntity {
  name: string
  mark: Mark
  changes: Change[]
}

export interface Comparison {
  before: ComparedVersion
  after: ComparedVersion
  /**
   * Both versions together, so removed items can be drawn, with every changed item marked. A
   * reversed Dependency makes a cycle in it, even though neither version has one.
   */
  graph: Graph
  /** In the order of `graph`: the "after" version's entities, then the removed ones. */
  changed: ChangedEntity[]
  /** The total number of Changes, which is not the number of changed entities. */
  changeCount: number
}

/** Unambiguous for any names. */
const keyOf = ({ upstream, downstream }: Dependency) => JSON.stringify([upstream, downstream])

/** Works out the Changes between two versions of a Document, neither with Validation errors. */
export function compare(before: ComparedVersion, after: ComparedVersion): Comparison {
  const beforeNames = new Set(before.graph.entities.map((e) => e.name))
  const afterNames = new Set(after.graph.entities.map((e) => e.name))
  const beforeKeys = new Set(before.graph.dependencies.map(keyOf))
  const afterKeys = new Set(after.graph.dependencies.map(keyOf))

  const dependencies: Dependency[] = [
    ...after.graph.dependencies.map((d) =>
      beforeKeys.has(keyOf(d)) ? d : { ...d, mark: 'added' as const },
    ),
    ...before.graph.dependencies
      .filter((d) => !afterKeys.has(keyOf(d)))
      .map((d) => ({ ...d, mark: 'removed' as const })),
  ]
  const dependencyChanges = new Map<string, Change[]>()
  for (const { upstream, downstream, mark } of dependencies) {
    if (!mark) continue
    const changes = dependencyChanges.get(downstream) ?? []
    changes.push({ type: 'dependency', mark, upstream })
    dependencyChanges.set(downstream, changes)
  }

  const changed: ChangedEntity[] = []
  const entities = [
    ...after.graph.entities,
    ...before.graph.entities.filter((e) => !afterNames.has(e.name)),
  ].map((entity) => {
    const { name } = entity
    const changes = dependencyChanges.get(name) ?? []
    let mark: Mark = 'altered'
    if (!beforeNames.has(name)) mark = 'added'
    else if (!afterNames.has(name)) mark = 'removed'
    if (mark !== 'altered') changes.unshift({ type: 'entity', mark })
    if (changes.length === 0) return entity
    changed.push({ name, mark, changes })
    return { ...entity, mark }
  })

  return {
    before,
    after,
    graph: { entities, dependencies },
    changed,
    changeCount: changed.reduce((total, { changes }) => total + changes.length, 0),
  }
}

/**
 * The graph a Comparison draws: the changed entities, the unchanged ends of changed Dependencies
 * (muted), and every Dependency between those.
 */
export function condensedGraph({ graph }: Comparison): Graph {
  const changed = new Set(graph.entities.filter((e) => e.mark).map((e) => e.name))
  const drawn = new Set(changed)
  for (const { upstream, mark } of graph.dependencies) if (mark) drawn.add(upstream)
  return {
    entities: graph.entities
      .filter((e) => drawn.has(e.name))
      .map((e) => (changed.has(e.name) ? e : { ...e, muted: true as const })),
    dependencies: graph.dependencies.filter(
      (d) => drawn.has(d.upstream) && drawn.has(d.downstream),
    ),
  }
}

/** The newest version that has the entity: "after", or "before" once it has been removed. */
export function latestVersionOf({ before, after }: Comparison, name: string): ComparedVersion {
  return after.graph.entities.some((e) => e.name === name) ? after : before
}
