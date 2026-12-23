// PROTOTYPE: pure Comparison logic. No React, DOM or Cytoscape.
import {
  entityDetails,
  trace,
  type Dependency,
  type Document,
  type Graph,
  type Json,
  type LoadResult,
} from '@/domain'

export type Mark = 'added' | 'removed' | 'altered'

export interface PropertyChange {
  key: string
  before?: Json
  after?: Json
}

export type Change =
  | { type: 'entity'; mark: 'added' | 'removed' }
  | { type: 'dependency'; mark: 'added' | 'removed'; upstream: string }
  | { type: 'description'; before?: string; after?: string }
  | { type: 'properties'; properties: PropertyChange[] }
  | { type: 'documented'; documented: boolean }
  | { type: 'renamed'; from: string }

/** One entity's Changes. A Dependency Change belongs to the entity that has the dependency. */
export interface ChangedEntity {
  name: string
  mark: Mark
  changes: Change[]
  /** Everything Downstream of the Changes that spread, in either document, including changed ones. */
  downstream: Set<string>
  /** `downstream` without entities that have Changes of their own. */
  affected: Set<string>
}

export interface Comparison {
  /** With Likely renamed entities already under their new names. */
  before: LoadResult
  after: LoadResult
  /** Both versions together, so removed items can be drawn. May contain a cycle. */
  graph: Graph
  document: Document
  /** Most Affected first. */
  changed: ChangedEntity[]
  changedByName: Map<string, ChangedEntity>
  affected: Set<string>
  changeCount: number
  dependencyMarks: { dependency: Dependency; mark: 'added' | 'removed' }[]
}

export const dependencyKey = (d: Dependency) => JSON.stringify([d.upstream, d.downstream])

const spreads = (change: Change) =>
  change.type === 'entity' || change.type === 'dependency' || change.type === 'properties'

/**
 * Likely renames, as new name to old name: one entity removed and one added with the same
 * dependencies and dependents. Skips entities with no links, and anything with two candidates.
 */
function likelyRenames(before: Graph, after: Graph): Map<string, string> {
  const candidates = (graph: Graph, other: Graph) => {
    const others = new Set(other.entities.map((e) => e.name))
    const byLinks = new Map<string, string[]>()
    for (const { name, undocumented } of graph.entities) {
      if (undocumented || others.has(name)) continue
      const upstream = graph.dependencies.filter((d) => d.downstream === name)
      const downstream = graph.dependencies.filter((d) => d.upstream === name)
      if (upstream.length + downstream.length === 0) continue
      const key = JSON.stringify([
        upstream.map((d) => d.upstream).sort(),
        downstream.map((d) => d.downstream).sort(),
      ])
      byLinks.set(key, [...(byLinks.get(key) ?? []), name])
    }
    return byLinks
  }
  const removed = candidates(before, after)
  const renames = new Map<string, string>()
  for (const [key, added] of candidates(after, before)) {
    const from = removed.get(key)
    if (added.length === 1 && from?.length === 1) renames.set(added[0]!, from[0]!)
  }
  return renames
}

/** The "before" version with each Likely renamed entity under its new name. */
function withNewNames(loaded: LoadResult, renames: Map<string, string>): LoadResult {
  const newNames = new Map([...renames].map(([to, from]) => [from, to]))
  const rename = (name: string) => newNames.get(name) ?? name
  return {
    ...loaded,
    document: loaded.document && {
      ...loaded.document,
      entities: loaded.document.entities.map((e) => ({
        ...e,
        name: rename(e.name),
        dependencies: e.dependencies.map(rename),
      })),
    },
    graph: {
      entities: loaded.graph.entities.map((e) => ({ ...e, name: rename(e.name) })),
      dependencies: loaded.graph.dependencies.map((d) => ({
        upstream: rename(d.upstream),
        downstream: rename(d.downstream),
      })),
    },
  }
}

/** `structureOnly` counts only entities and Dependencies added or removed. */
export function compare(
  original: LoadResult,
  after: LoadResult,
  structureOnly = false,
): Comparison {
  const renames = likelyRenames(original.graph, after.graph)
  const before = withNewNames(original, renames)
  const beforeEntities = new Map(before.graph.entities.map((e) => [e.name, e]))
  const afterEntities = new Map(after.graph.entities.map((e) => [e.name, e]))
  const beforeDeps = new Set(before.graph.dependencies.map(dependencyKey))
  const afterDeps = new Set(after.graph.dependencies.map(dependencyKey))
  const removedDeps = before.graph.dependencies.filter((d) => !afterDeps.has(dependencyKey(d)))
  const addedDeps = after.graph.dependencies.filter((d) => !beforeDeps.has(dependencyKey(d)))

  const graph: Graph = {
    entities: [
      ...after.graph.entities,
      ...before.graph.entities.filter((e) => !afterEntities.has(e.name)),
    ],
    dependencies: [...after.graph.dependencies, ...removedDeps],
  }
  const documentedAfter = new Set(after.document?.entities.map((e) => e.name))
  const document: Document = {
    entities: [
      ...(after.document?.entities ?? []),
      ...(before.document?.entities ?? []).filter(
        (e) => !documentedAfter.has(e.name) && !afterEntities.has(e.name),
      ),
    ],
  }

  const changed: ChangedEntity[] = []
  for (const { name } of graph.entities) {
    const was = beforeEntities.get(name)
    const is = afterEntities.get(name)
    const changes: Change[] = []
    const from = renames.get(name)
    if (from !== undefined) changes.push({ type: 'renamed', from })
    if (!was) changes.push({ type: 'entity', mark: 'added' })
    else if (!is) changes.push({ type: 'entity', mark: 'removed' })
    else if (structureOnly) {
      // Skips the other kinds of Change.
    } else if (was.undocumented !== is.undocumented) {
      changes.push({ type: 'documented', documented: !is.undocumented })
    } else if (!is.undocumented) {
      if (was.description !== is.description) {
        changes.push({ type: 'description', before: was.description, after: is.description })
      }
      const properties = changedProperties(before, after, name)
      if (properties.length > 0) changes.push({ type: 'properties', properties })
    }
    for (const d of addedDeps) {
      if (d.downstream === name) {
        changes.push({ type: 'dependency', mark: 'added', upstream: d.upstream })
      }
    }
    for (const d of removedDeps) {
      if (d.downstream === name) {
        changes.push({ type: 'dependency', mark: 'removed', upstream: d.upstream })
      }
    }
    if (changes.length === 0) continue
    const downstream = changes.some(spreads)
      ? new Set([
          ...trace(before.graph, name, 'downstream').entities,
          ...trace(after.graph, name, 'downstream').entities,
        ])
      : new Set<string>()
    downstream.delete(name)
    const mark: Mark = !was ? 'added' : !is ? 'removed' : 'altered'
    changed.push({ name, mark, changes, downstream, affected: new Set() })
  }

  const changedByName = new Map(changed.map((c) => [c.name, c]))
  const affected = new Set<string>()
  for (const entity of changed) {
    for (const name of entity.downstream) {
      if (changedByName.has(name)) continue
      entity.affected.add(name)
      affected.add(name)
    }
  }
  changed.sort((a, b) => b.affected.size - a.affected.size || a.name.localeCompare(b.name))

  return {
    before,
    after,
    graph,
    document,
    changed,
    changedByName,
    affected,
    changeCount: changed.reduce((total, c) => total + c.changes.length, 0),
    dependencyMarks: [
      ...addedDeps.map((dependency) => ({ dependency, mark: 'added' as const })),
      ...removedDeps.map((dependency) => ({ dependency, mark: 'removed' as const })),
    ],
  }
}

function propertiesOf({ document, graph }: LoadResult, name: string) {
  return new Map(entityDetails(document, graph, name, [])?.properties ?? [])
}

/** Every property of the entity in either version, flattened to dotted keys. */
export function allProperties(before: LoadResult, after: LoadResult, name: string) {
  const was = propertiesOf(before, name)
  const is = propertiesOf(after, name)
  return [...new Set([...is.keys(), ...was.keys()])].map((key): PropertyChange => ({
    key,
    before: was.get(key),
    after: is.get(key),
  }))
}

export const isAltered = ({ before, after }: PropertyChange) =>
  JSON.stringify(before) !== JSON.stringify(after)

const changedProperties = (before: LoadResult, after: LoadResult, name: string) =>
  allProperties(before, after, name).filter(isAltered)

/** The changed and Affected entities for the whole Comparison, or for one picked entity. */
export function impactOf(comparison: Comparison, picked: string | null) {
  const { changed, changedByName, graph, dependencyMarks } = comparison
  const roots = picked === null ? changed : [changedByName.get(picked)!]
  const entities = new Set<string>()
  // Entities the impact passes through, so a description edit doesn't light up its links.
  const carriers = new Set<string>()
  for (const root of roots) {
    entities.add(root.name)
    if (root.changes.some(spreads)) carriers.add(root.name)
    for (const name of root.downstream) {
      entities.add(name)
      carriers.add(name)
    }
  }
  const marked = new Set(dependencyMarks.map(({ dependency }) => dependencyKey(dependency)))
  const dependencies = graph.dependencies.filter(
    (d) =>
      (carriers.has(d.upstream) && carriers.has(d.downstream)) ||
      (marked.has(dependencyKey(d)) && entities.has(d.downstream)),
  )
  const context = new Set<string>()
  for (const { upstream, downstream } of graph.dependencies) {
    if (entities.has(downstream) && !entities.has(upstream)) context.add(upstream)
  }
  return { entities, dependencies, context }
}
