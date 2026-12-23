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
  /**
   * Every Affected entity, in the order of `graph`, with its causes: the changed entities that reach
   * it without passing through another changed entity, in the order of `changed`.
   */
  affected: ReadonlyMap<string, readonly string[]>
}

/** Unambiguous for any names. */
const keyOf = ({ upstream, downstream }: Dependency) => JSON.stringify([upstream, downstream])

/**
 * Follows both versions at once. That finds the same entities as following each one separately: past
 * the last changed entity on any path, every Dependency is unchanged, so it is in both versions.
 */
function affectedBy(changed: readonly ChangedEntity[], graph: Graph): Comparison['affected'] {
  const next = new Map<string, string[]>()
  for (const { upstream, downstream } of graph.dependencies) {
    const list = next.get(upstream)
    if (list) list.push(downstream)
    else next.set(upstream, [downstream])
  }
  const changedNames = new Set(changed.map((c) => c.name))
  const causes = new Map<string, string[]>()
  for (const { name: cause } of changed) {
    const seen = new Set<string>()
    const queue = [cause]
    for (let name = queue.pop(); name !== undefined; name = queue.pop()) {
      for (const child of next.get(name) ?? []) {
        if (changedNames.has(child) || seen.has(child)) continue
        seen.add(child)
        queue.push(child)
        const list = causes.get(child)
        if (list) list.push(cause)
        else causes.set(child, [cause])
      }
    }
  }
  return new Map(
    graph.entities.flatMap(({ name }) => {
      const list = causes.get(name)
      return list ? [[name, list] as const] : []
    }),
  )
}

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

  const graph = { entities, dependencies }
  return {
    before,
    after,
    graph,
    changed,
    changeCount: changed.reduce((total, { changes }) => total + changes.length, 0),
    affected: affectedBy(changed, graph),
  }
}

/** The newest version that has the entity: "after", or "before" once it has been removed. */
export function latestVersionOf({ before, after }: Comparison, name: string): ComparedVersion {
  return after.graph.entities.some((e) => e.name === name) ? after : before
}
