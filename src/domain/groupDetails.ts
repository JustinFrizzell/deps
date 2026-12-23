import type { MarkedName } from './comparedDetails'
import type { Comparison } from './comparison'
import { affectedGroups } from './condensedGraph'
import { reach, adjacency } from './trace'

/** Everything the card of a group of Affected entities shows. */
export interface GroupDetails {
  causes: MarkedName[]
  /** The members that nothing depends on, inside the group or out. */
  final: string[]
  /** The final entities that the members reach outside the group, in either version. */
  finalOutside: MarkedName[]
  /** The other members. */
  between: string[]
}

/** The details of the group with this id, expanded or not, or null if there is none. */
export function groupDetails(comparison: Comparison, id: string): GroupDetails | null {
  const { before, after, graph, changed } = comparison
  const group = affectedGroups(comparison).find((g) => g.id === id)
  if (!group) return null
  const marks = new Map(changed.map(({ name, mark }) => [name, mark]))
  const marked = (name: string): MarkedName => {
    const mark = marks.get(name)
    return { name, ...(mark && { mark }) }
  }
  // Each version on its own, as one's final entity can lead on in the other.
  const final = new Set(
    [before, after].flatMap((version) => {
      const dependents = adjacency(version.graph, 'upstream', 'downstream')
      return [...reach(group.members, dependents)].filter((name) => !dependents.has(name))
    }),
  )
  const members = new Set(group.members)
  return {
    causes: group.causes.map(marked),
    final: group.members.filter((name) => final.has(name)),
    finalOutside: graph.entities
      .filter(({ name }) => final.has(name) && !members.has(name))
      .map(({ name }) => marked(name)),
    between: group.members.filter((name) => !final.has(name)),
  }
}
