import { deepEqual } from './deepEqual'
import { extraProperties } from './entityDetails'
import { likelyRenames, withNewNames } from './likelyRenames'
import type { Dependency, Entity, Graph, Json, LoadResult, Mark } from './types'

/** One version of the Document in a Comparison. */
export type ComparedVersion = Pick<LoadResult, 'document' | 'graph'>

/** An altered property, with its dotted key. A version without the property has no value here. */
export interface PropertyChange {
  key: string
  before?: Json
  after?: Json
}

export type Change =
  | { type: 'entity'; mark: 'added' | 'removed' }
  | { type: 'dependency'; mark: 'added' | 'removed'; upstream: string }
  | { type: 'description'; before?: string; after?: string }
  /** All the altered properties of one entity, other than its description. */
  | { type: 'properties'; properties: PropertyChange[] }
  /** An Undocumented entity became documented, or the reverse. */
  | { type: 'documented'; documented: boolean }
  /** The entity is Likely renamed. */
  | { type: 'renamed'; from: string }

/** An entity with at least one Change. A Dependency's Change belongs to its downstream end. */
export interface ChangedEntity {
  name: string
  mark: Mark
  changes: Change[]
}

export interface Comparison {
  /** With Likely renamed entities under their new names. */
  before: ComparedVersion
  /** With each Likely renamed entity's old name on its graph, but no marks. */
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
   * Every Affected entity, in the order of `graph`, with its causes: the changed entities that could
   * matter to it and reach it without passing through another such entity, in the order of `changed`.
   */
  affected: ReadonlyMap<string, readonly string[]>
}

/** Unambiguous for any names. */
const keyOf = ({ upstream, downstream }: Dependency) => JSON.stringify([upstream, downstream])

const isStructural = ({ type }: Change) =>
  type === 'entity' || type === 'dependency' || type === 'renamed'

/** Whether a Change makes the entities Downstream of it Affected. */
export const affectsOthers = ({ type }: Change) =>
  type === 'entity' || type === 'dependency' || type === 'properties'

/**
 * Follows both versions at once. That finds the same entities as following each one separately: past
 * the last cause on any path, every Dependency is unchanged, so it is in both versions. A changed
 * entity that isn't a cause is passed through.
 */
function affectedBy(changed: readonly ChangedEntity[], graph: Graph): Comparison['affected'] {
  const next = new Map<string, string[]>()
  for (const { upstream, downstream } of graph.dependencies) {
    const list = next.get(upstream)
    if (list) list.push(downstream)
    else next.set(upstream, [downstream])
  }
  const changedNames = new Set(changed.map((c) => c.name))
  const causeNames = new Set(
    changed.filter((c) => c.changes.some(affectsOthers)).map((c) => c.name),
  )
  const causes = new Map<string, string[]>()
  for (const cause of causeNames) {
    const seen = new Set<string>()
    const queue = [cause]
    for (let name = queue.pop(); name !== undefined; name = queue.pop()) {
      for (const child of next.get(name) ?? []) {
        if (causeNames.has(child) || seen.has(child)) continue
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
      const list = changedNames.has(name) ? undefined : causes.get(name)
      return list ? [[name, list] as const] : []
    }),
  )
}

const entriesOf = ({ document }: ComparedVersion) =>
  new Map(document?.entities.map((entity) => [entity.name, entity]))

/** The Changes to the entry of an entity that is in both versions. Undocumented ones have none. */
function entryChanges(before: Entity | undefined, after: Entity | undefined): Change[] {
  if (!before || !after) {
    return before === after ? [] : [{ type: 'documented', documented: after !== undefined }]
  }
  const changes: Change[] = []
  if (before.description !== after.description) {
    changes.push({
      type: 'description',
      ...(before.description === undefined ? {} : { before: before.description }),
      ...(after.description === undefined ? {} : { after: after.description }),
    })
  }
  const was = new Map(extraProperties(before))
  const is = new Map(extraProperties(after))
  const properties = [...new Set([...is.keys(), ...was.keys()])]
    .filter((key) => !deepEqual(was.get(key), is.get(key)))
    .map((key): PropertyChange => {
      const [old, now] = [was.get(key), is.get(key)]
      return {
        key,
        ...(old === undefined ? {} : { before: old }),
        ...(now === undefined ? {} : { after: now }),
      }
    })
  if (properties.length > 0) changes.push({ type: 'properties', properties })
  return changes
}

/** Everything in a Comparison that follows from its Changes, given both versions together. */
function comparisonOf(
  versions: Pick<Comparison, 'before' | 'after'>,
  union: Graph,
  changed: ChangedEntity[],
): Comparison {
  const marks = new Map(changed.map(({ name, mark }) => [name, mark]))
  const entities = union.entities.map((entity) => {
    const mark = marks.get(entity.name)
    return mark === entity.mark ? entity : { ...entity, mark }
  })
  const graph = { entities, dependencies: union.dependencies }
  return {
    ...versions,
    graph,
    changed,
    changeCount: changed.reduce((total, { changes }) => total + changes.length, 0),
    affected: affectedBy(changed, graph),
  }
}

/** Works out the Changes between two versions of a Document, neither with Validation errors. */
export function compare(original: ComparedVersion, latest: ComparedVersion): Comparison {
  const renames = likelyRenames(original.graph, latest.graph)
  const before = withNewNames(original, renames)
  const oldNames = new Map([...renames].map(([from, to]) => [to, from]))
  const after = {
    document: latest.document,
    graph: {
      ...latest.graph,
      entities: latest.graph.entities.map((entity) => {
        const renamedFrom = oldNames.get(entity.name)
        return renamedFrom === undefined ? entity : { ...entity, renamedFrom }
      }),
    },
  }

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

  const beforeEntries = entriesOf(before)
  const afterEntries = entriesOf(after)
  const changed: ChangedEntity[] = []
  const entities = [
    ...after.graph.entities,
    ...before.graph.entities.filter((e) => !afterNames.has(e.name)),
  ]
  for (const { name } of entities) {
    let mark: Mark = 'altered'
    if (!beforeNames.has(name)) mark = 'added'
    else if (!afterNames.has(name)) mark = 'removed'
    const renamedFrom = oldNames.get(name)
    const changes: Change[] = [
      ...(renamedFrom === undefined ? [] : [{ type: 'renamed' as const, from: renamedFrom }]),
      ...(mark === 'altered'
        ? entryChanges(beforeEntries.get(name), afterEntries.get(name))
        : [{ type: 'entity' as const, mark }]),
      ...(dependencyChanges.get(name) ?? []),
    ]
    if (changes.length > 0) changed.push({ name, mark, changes })
  }
  return comparisonOf({ before, after }, { entities, dependencies }, changed)
}

/**
 * The Comparison without the Changes to descriptions, properties and documentation, and without what
 * they affect. The difference in `changeCount` is how many this hides.
 */
export function structureOnly({ before, after, graph, changed }: Comparison): Comparison {
  const structural = changed
    .map((entity) => ({ ...entity, changes: entity.changes.filter(isStructural) }))
    .filter(({ changes }) => changes.length > 0)
  return comparisonOf({ before, after }, graph, structural)
}
