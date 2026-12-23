import type { StateCreator } from 'zustand'
import {
  affectedGroups,
  compare,
  condensedGraph,
  entityNames,
  hasErrors,
  loadDocument,
  type Comparison,
  type Graph,
  type LoadResult,
} from '@/domain'
import { readInjectedComparison } from '@/platform'
import type { AppState } from './index'

export interface ComparisonSlice {
  /**
   * Whether this file holds both Documents of a Comparison. It is then read-only and leaves Local
   * edits alone, even when the versions can't be compared.
   */
  isComparisonFile: boolean
  /** Null in an ordinary file, and when either version has Validation errors. */
  comparison: Comparison | null
  /** Whether the full "after" graph is drawn, without marks, instead of the condensed one. */
  fullGraph: boolean
  /**
   * Switches between the two, keeping the expanded groups. Exits Focus, and closes the card if its
   * entity isn't in the graph. Going back expands the group that the Selected entity is in.
   */
  setFullGraph(fullGraph: boolean): void
  /** The ids of the groups of Affected entities that the condensed graph draws as their entities. */
  expandedGroups: ReadonlySet<string>
  /** Expands a drawn group, keeping the selection, card and Focus. */
  expandGroup(id: string): void
  /** Expands the drawn group that this entity is in, if it is in one. */
  expandGroupOf(name: string): void
  collapseAllGroups(): void
}

interface InjectedComparison {
  afterText: string
  after: LoadResult
  comparison: Comparison | null
}

function loadInjectedComparison(): InjectedComparison | null {
  const texts = readInjectedComparison()
  if (texts === null) return null
  const before = loadDocument(texts.before)
  const after = loadDocument(texts.after)
  const comparable = !hasErrors(before.diagnostics) && !hasErrors(after.diagnostics)
  return {
    afterText: texts.after,
    after,
    comparison: comparable ? compare(before, after) : null,
  }
}

/** The Comparison this file opens with, or null in an ordinary file. Also used by documentSlice. */
export const injectedComparison = loadInjectedComparison()

/**
 * The graph a Comparison file draws. Keep the store's `graph` set to it: search, Trace modes, Focus
 * and the graph adapter all work on that.
 */
export function comparisonGraph({
  comparison,
  after,
  fullGraph,
  expandedGroups,
}: Pick<InjectedComparison, 'comparison' | 'after'> &
  Pick<ComparisonSlice, 'fullGraph' | 'expandedGroups'>): Graph {
  return comparison === null || fullGraph ? after.graph : condensedGraph(comparison, expandedGroups)
}

export const createComparisonSlice: StateCreator<AppState, [], [], ComparisonSlice> = (
  set,
  get,
) => ({
  isComparisonFile: injectedComparison !== null,
  comparison: injectedComparison?.comparison ?? null,
  fullGraph: false,
  expandedGroups: new Set(),
  setFullGraph: (fullGraph) => {
    if (injectedComparison === null) return
    const { comparison } = injectedComparison
    const { hoveredId, selectedId } = get()
    let { expandedGroups } = get()
    if (!fullGraph && comparison !== null && selectedId !== null) {
      const group = affectedGroups(comparison).find((g) => g.members.includes(selectedId))
      if (group) expandedGroups = new Set([...expandedGroups, group.id])
    }
    const graph = comparisonGraph({ ...injectedComparison, fullGraph, expandedGroups })
    const keepCard = hoveredId !== null && entityNames(graph).includes(hoveredId)
    set({
      fullGraph,
      expandedGroups,
      graph,
      focusedIds: null,
      ...(keepCard ? {} : { hoveredId: null, card: { locked: false, visible: false } }),
    })
  },
  expandGroup: (id) => {
    if (injectedComparison === null) return
    const { graph, fullGraph, focusedIds } = get()
    const group = graph.entities.find((entity) => entity.name === id)?.group
    if (!group) return
    const expandedGroups = new Set([...get().expandedGroups, id])
    set({
      expandedGroups,
      graph: comparisonGraph({ ...injectedComparison, fullGraph, expandedGroups }),
      focusedIds:
        focusedIds && focusedIds.flatMap((name) => (name === id ? group.members : [name])),
    })
  },
  expandGroupOf: (name) => {
    const { graph, expandGroup } = get()
    const group = graph.entities.find((entity) => entity.group?.members.includes(name))
    if (group) expandGroup(group.name)
  },
  collapseAllGroups: () => {
    if (injectedComparison === null || injectedComparison.comparison === null) return
    const { fullGraph, focusedIds } = get()
    const expandedGroups = new Set<string>()
    const groupOf = new Map(
      affectedGroups(injectedComparison.comparison).flatMap(({ id, members }) =>
        members.map((member) => [member, id] as const),
      ),
    )
    set({
      expandedGroups,
      graph: comparisonGraph({ ...injectedComparison, fullGraph, expandedGroups }),
      // Focus then shows the whole group of each entity it showed.
      focusedIds: focusedIds && [...new Set(focusedIds.map((name) => groupOf.get(name) ?? name))],
    })
  },
})
