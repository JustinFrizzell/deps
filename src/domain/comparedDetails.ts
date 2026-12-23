import { affectsOthers, type Change, type Comparison } from './comparison'
import { displayName, type NameParts } from './displayName'
import { extraProperties } from './entityDetails'
import { trace } from './trace'
import type { Dependency, Json, Mark } from './types'

/** A value that isn't altered, or what each version has, left out where it has none. */
export type ComparedValue<T extends Json = Json> = { value: T } | { before?: T; after?: T }

/** An entity named on another's Detail card, with its mark or that of the Dependency between them. */
export interface MarkedName {
  name: string
  mark?: Mark
}

/** Everything the Detail card shows about one entity in a Comparison. */
export interface ComparedDetails extends NameParts {
  name: string
  /** Unset when the entity has no Changes. */
  mark?: Mark
  /** The name it had, if it is Likely renamed. */
  renamedFrom?: string
  changeCount: number
  affected: boolean
  /** How many Affected entities are Downstream of it, if its Changes affect others at all. */
  affects: number
  /**
   * The changed entities it is Downstream of in either version whose Changes could matter to it, in
   * the order of `Comparison.changed`. Not only the nearest ones, unlike an AffectedGroup's causes.
   */
  downstreamOf: MarkedName[]
  /** Whether it has an entry of its own, or is only named as a dependency. */
  documented: ComparedValue<boolean>
  description?: ComparedValue<string>
  /** Extra properties flattened to dotted keys, the altered ones first. */
  properties: [key: string, value: ComparedValue][]
  /** Direct dependencies and dependents in either version, those with a changed Dependency first. */
  dependsOn: MarkedName[]
  usedBy: MarkedName[]
}

const descriptionsIn = ({ before, after }: Extract<Change, { type: 'description' }>) => ({
  ...(before !== undefined && { before }),
  ...(after !== undefined && { after }),
})

/** The entity's Change of this type. For the types of which it can only have one. */
const changeOf = <T extends 'description' | 'documented' | 'properties' | 'renamed'>(
  changes: readonly Change[],
  type: T,
) => changes.find((change): change is Extract<Change, { type: T }> => change.type === type)

function neighbours(dependencies: Dependency[], end: 'upstream' | 'downstream'): MarkedName[] {
  return dependencies
    .map(({ [end]: name, mark }) => ({ name, ...(mark && { mark }) }))
    .sort((a, b) => Number(!a.mark) - Number(!b.mark))
}

/**
 * The details of an entity in either version, or null if neither has it. Changes to an entry's
 * values are only told apart for an entity in both versions. What it affects and is Downstream of
 * goes by `shown`, the Comparison as filtered, and the rest by every Change.
 */
export function comparedDetails(
  { before, after, graph, changed }: Comparison,
  shown: Comparison,
  name: string,
  fileExtensions: readonly string[],
): ComparedDetails | null {
  if (!graph.entities.some((e) => e.name === name)) return null
  const [was, is] = [before, after].map(({ document }) =>
    document?.entities.find((e) => e.name === name),
  )
  const entry = is ?? was
  const entity = changed.find((c) => c.name === name)
  const changes = entity?.changes ?? []
  const shownChanges = shown.changed.find((c) => c.name === name)?.changes ?? []

  /** Everything that the entity reaches in either version, following each on its own. */
  const reached = (mode: 'upstream' | 'downstream') => {
    const names = new Set(
      [before, after].flatMap((version) => [...trace(version.graph, name, mode).entities]),
    )
    names.delete(name)
    return names
  }
  const upstream = reached('upstream')

  const renamed = changeOf(changes, 'renamed')
  const documented = changeOf(changes, 'documented')
  const compared = <T extends Json>(value: T): ComparedValue<T> => {
    if (!documented) return { value }
    return documented.documented ? { after: value } : { before: value }
  }
  const altered = changeOf(changes, 'properties')?.properties ?? []
  const alteredKeys = new Set(altered.map(({ key }) => key))
  const alteredDescription = changeOf(changes, 'description')
  const description = alteredDescription
    ? descriptionsIn(alteredDescription)
    : entry?.description !== undefined && compared(entry.description)

  return {
    name,
    ...displayName(name, fileExtensions),
    ...(entity && { mark: entity.mark }),
    ...(renamed && { renamedFrom: renamed.from }),
    changeCount: changes.length,
    affected: shown.affected.has(name),
    affects: shownChanges.some(affectsOthers)
      ? [...reached('downstream')].filter((other) => shown.affected.has(other)).length
      : 0,
    downstreamOf: shown.changed
      .filter((other) => upstream.has(other.name) && other.changes.some(affectsOthers))
      .map(({ name, mark }) => ({ name, mark })),
    documented: documented
      ? { before: !documented.documented, after: documented.documented }
      : { value: entry !== undefined },
    ...(description && { description }),
    properties: [
      ...altered.map(({ key, ...values }): [string, ComparedValue] => [key, values]),
      ...(entry ? extraProperties(entry) : [])
        .filter(([key]) => !alteredKeys.has(key))
        .map(([key, value]): [string, ComparedValue] => [key, compared(value)]),
    ],
    dependsOn: neighbours(
      graph.dependencies.filter((d) => d.downstream === name),
      'upstream',
    ),
    usedBy: neighbours(
      graph.dependencies.filter((d) => d.upstream === name),
      'downstream',
    ),
  }
}
