import type { Comparison } from './comparison'
import { affectedGroups } from './condensedGraph'
import type { Mark } from './types'

/** Everything the card of a group of Affected entities shows. */
export interface GroupDetails {
  causes: { name: string; mark: Mark }[]
  /** The members that nothing depends on, inside the group or out. */
  final: string[]
  /** The other members. */
  between: string[]
}

/** The details of the group with this id, expanded or not, or null if there is none. */
export function groupDetails(comparison: Comparison, id: string): GroupDetails | null {
  const group = affectedGroups(comparison).find((g) => g.id === id)
  if (!group) return null
  const marks = new Map(comparison.changed.map(({ name, mark }) => [name, mark]))
  // A changed Dependency never starts from a member, so both versions agree on this.
  const hasDependents = new Set(comparison.graph.dependencies.map((d) => d.upstream))
  return {
    causes: group.causes.map((name) => ({ name, mark: marks.get(name)! })),
    final: group.members.filter((name) => !hasDependents.has(name)),
    between: group.members.filter((name) => hasDependents.has(name)),
  }
}
