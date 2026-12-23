import type { StateCreator } from 'zustand'
import {
  affectedGroups,
  compare,
  condensedGraph,
  entityNames,
  hasErrors,
  loadDocument,
  structureOnly,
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
  /**
   * Every Change, whatever the filter hides. Null in an ordinary file, and when either version has
   * Validation errors. For what is shown, use `selectShownComparison`.
   */
  comparison: Comparison | null
  /** Whether the "before" version has Validation errors. The "after" one's are in `diagnostics`. */
  beforeHasErrors: boolean
  /** Whether Changes to descriptions, properties and documentation are hidden. */
  structureOnly: boolean
  /**
   * Turns that filter on or off. Unless the full graph is drawn, this has the same effect on Focus,
   * the card, the selection and the groups as going back to the condensed graph.
   */
  setStructureOnly(structureOnly: boolean): void
  /** Whether the full "after" graph is drawn, without marks, instead of the condensed one. */
  fullGraph: boolean
  /**
   * Switches between the two, keeping the expanded groups. Exits Focus, and closes the card if its
   * entity isn't in the graph, or its group isn't in the condensed one. Going back expands the group that the Selected entity is in.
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
  beforeHasErrors: boolean
  comparison: Comparison | null
  /** `comparison` as the Structure only filter shows it. */
  structural: Comparison | null
}

function loadInjectedComparison(): InjectedComparison | null {
  const texts = readInjectedComparison()
  if (texts === null) return null
  const before = loadDocument(texts.before)
  const after = loadDocument(texts.after)
  const beforeHasErrors = hasErrors(before.diagnostics)
  const comparable = !beforeHasErrors && !hasErrors(after.diagnostics)
  const comparison = comparable ? compare(before, after) : null
  return {
    afterText: texts.after,
    after,
    beforeHasErrors,
    comparison,
    structural: comparison && structureOnly(comparison),
  }
}

/** The Comparison this file opens with, or null in an ordinary file. Also used by documentSlice. */
export const injectedComparison = loadInjectedComparison()

/** The Comparison without the Changes that the filter hides. */
export const selectShownComparison = ({ structureOnly }: Pick<ComparisonSlice, 'structureOnly'>) =>
  (structureOnly ? injectedComparison?.structural : injectedComparison?.comparison) ?? null

/**
 * The graph a Comparison file draws. Keep the store's `graph` set to it: search, Trace modes, Focus
 * and the graph adapter all work on that.
 */
export function comparisonGraph(
  after: LoadResult,
  state: Pick<ComparisonSlice, 'structureOnly' | 'fullGraph' | 'expandedGroups'>,
): Graph {
  const shown = selectShownComparison(state)
  if (shown === null) return after.graph
  return state.fullGraph ? shown.after.graph : condensedGraph(shown, state.expandedGroups)
}

/** What a Comparison file opens with. Also used by documentSlice. */
export const INITIAL_COMPARISON_VIEW = {
  structureOnly: true,
  fullGraph: false,
  expandedGroups: new Set<string>(),
}

export const createComparisonSlice: StateCreator<AppState, [], [], ComparisonSlice> = (
  set,
  get,
) => ({
  isComparisonFile: injectedComparison !== null,
  comparison: injectedComparison?.comparison ?? null,
  beforeHasErrors: injectedComparison?.beforeHasErrors ?? false,
  ...INITIAL_COMPARISON_VIEW,
  setStructureOnly: (structureOnly) => {
    set({ structureOnly })
    // Redraws with the filter. The full graph doesn't depend on it.
    if (!get().fullGraph) get().setFullGraph(false)
  },
  setFullGraph: (fullGraph) => {
    if (injectedComparison === null) return
    const { structureOnly, hoveredId, selectedId } = get()
    const shown = selectShownComparison({ structureOnly })
    let { expandedGroups } = get()
    if (!fullGraph && shown !== null && selectedId !== null) {
      const group = affectedGroups(shown).find((g) => g.members.includes(selectedId))
      if (group) expandedGroups = new Set([...expandedGroups, group.id])
    }
    const graph = comparisonGraph(injectedComparison.after, {
      structureOnly,
      fullGraph,
      expandedGroups,
    })
    const inComparison = !fullGraph && shown !== null ? affectedGroups(shown) : []
    const keepCard =
      hoveredId !== null &&
      (entityNames(graph).includes(hoveredId) || inComparison.some(({ id }) => id === hoveredId))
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
    const { graph, structureOnly, fullGraph, focusedIds, card } = get()
    const group = graph.entities.find((entity) => entity.name === id)?.group
    if (!group) return
    const expandedGroups = new Set([...get().expandedGroups, id])
    set({
      expandedGroups,
      graph: comparisonGraph(injectedComparison.after, {
        structureOnly,
        fullGraph,
        expandedGroups,
      }),
      focusedIds:
        focusedIds && focusedIds.flatMap((name) => (name === id ? group.members : [name])),
      // There is no group to keep clear of any more, but a pinned card doesn't move.
      ...(card.locked ? {} : { hoveredGroup: null }),
    })
  },
  expandGroupOf: (name) => {
    const { graph, expandGroup } = get()
    const group = graph.entities.find((entity) => entity.group?.members.includes(name))
    if (group) expandGroup(group.name)
  },
  collapseAllGroups: () => {
    const { structureOnly, fullGraph, focusedIds } = get()
    const shown = selectShownComparison({ structureOnly })
    if (injectedComparison === null || shown === null) return
    const expandedGroups = new Set<string>()
    const groupOf = new Map(
      affectedGroups(shown).flatMap(({ id, members }) =>
        members.map((member) => [member, id] as const),
      ),
    )
    set({
      expandedGroups,
      graph: comparisonGraph(injectedComparison.after, {
        structureOnly,
        fullGraph,
        expandedGroups,
      }),
      // Focus then shows the whole group of each entity it showed.
      focusedIds: focusedIds && [...new Set(focusedIds.map((name) => groupOf.get(name) ?? name))],
    })
  },
})
