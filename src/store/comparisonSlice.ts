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
   * Whether this file holds a Comparison. It is then read-only and leaves Local edits alone, even
   * when the versions can't be compared.
   */
  isComparisonFile: boolean
  /**
   * Every Change, whatever the filter hides. Null in an ordinary file, and when either version has
   * Validation errors. For what is shown, use `selectShownComparison`.
   */
  comparison: Comparison | null
  /** `comparison` as the Structure only filter shows it. */
  structuralComparison: Comparison | null
  /** Whether the "before" version has Validation errors. The "after" one's are in `diagnostics`. */
  beforeHasErrors: boolean
  /** Whether the file has a "before" version but no "after" one. */
  afterIsMissing: boolean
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
   * entity isn't in the graph, or its group isn't in the condensed one. Going back expands the group
   * that the Selected entity is in.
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
  initialState: ComparisonState
}

type ComparisonState = Pick<
  ComparisonSlice,
  | 'isComparisonFile'
  | 'comparison'
  | 'structuralComparison'
  | 'beforeHasErrors'
  | 'afterIsMissing'
  | 'structureOnly'
  | 'fullGraph'
  | 'expandedGroups'
>

const ORDINARY_FILE: ComparisonState = {
  isComparisonFile: false,
  comparison: null,
  structuralComparison: null,
  beforeHasErrors: false,
  afterIsMissing: false,
  structureOnly: true,
  fullGraph: false,
  expandedGroups: new Set(),
}

function loadInjectedComparison(): InjectedComparison | null {
  const texts = readInjectedComparison()
  if (texts === null) return null
  const before = loadDocument(texts.before)
  // A missing version is as good as an invalid one: there is no Document or graph.
  const afterText = texts.after ?? ''
  const after = loadDocument(afterText)
  const beforeHasErrors = hasErrors(before.diagnostics)
  const comparable = !beforeHasErrors && !hasErrors(after.diagnostics)
  const comparison = comparable ? compare(before, after) : null
  return {
    afterText,
    after,
    initialState: {
      ...ORDINARY_FILE,
      isComparisonFile: true,
      comparison,
      structuralComparison: comparison && structureOnly(comparison),
      beforeHasErrors,
      afterIsMissing: texts.after === null,
    },
  }
}

/** The Comparison this file opens with, or null in an ordinary file. Also used by documentSlice. */
export const injectedComparison = loadInjectedComparison()

/** The Comparison without the Changes that the filter hides. */
export const selectShownComparison = ({
  structureOnly,
  structuralComparison,
  comparison,
}: Pick<ComparisonSlice, 'structureOnly' | 'structuralComparison' | 'comparison'>) =>
  structureOnly ? structuralComparison : comparison

/**
 * The graph to draw for a Comparison, or null when there is none. Keep the store's `graph` set to
 * it: search, Trace modes, Focus and the graph adapter all work on that.
 */
export function comparisonGraph(state: ComparisonState): Graph | null {
  const shown = selectShownComparison(state)
  if (shown === null) return null
  return state.fullGraph ? shown.after.graph : condensedGraph(shown, state.expandedGroups)
}

export const createComparisonSlice: StateCreator<AppState, [], [], ComparisonSlice> = (
  set,
  get,
) => {
  /** The changes with the graph that they lead to. */
  const redrawn = (changes: Partial<ComparisonState>) => {
    const graph = comparisonGraph({ ...get(), ...changes })
    return { ...changes, ...(graph && { graph }) }
  }

  /** Redraws for another filter or graph, keeping what it can of the view. */
  const switchTo = (changes: Partial<Pick<ComparisonSlice, 'structureOnly' | 'fullGraph'>>) => {
    const state = { ...get(), ...changes }
    const { fullGraph, hoveredId, selectedId } = state
    const shown = selectShownComparison(state)
    if (shown === null) return
    const groups = fullGraph ? [] : affectedGroups(shown)
    const selected = groups.find((g) => selectedId !== null && g.members.includes(selectedId))
    const next = redrawn({
      ...changes,
      ...(selected && { expandedGroups: new Set([...state.expandedGroups, selected.id]) }),
    })
    const cardIds = [...entityNames(next.graph ?? state.graph), ...groups.map(({ id }) => id)]
    const keepCard = hoveredId !== null && cardIds.includes(hoveredId)
    set({
      ...next,
      focusedIds: null,
      ...(keepCard ? {} : { hoveredId: null, card: { locked: false, visible: false } }),
    })
  }

  return {
    ...(injectedComparison?.initialState ?? ORDINARY_FILE),
    setStructureOnly: (structureOnly) => {
      // The full graph doesn't depend on it.
      if (get().fullGraph) set({ structureOnly })
      else switchTo({ structureOnly })
    },
    setFullGraph: (fullGraph) => switchTo({ fullGraph }),
    expandGroup: (id) => {
      const { graph, focusedIds, card, expandedGroups } = get()
      const group = graph.entities.find((entity) => entity.name === id)?.group
      if (!group) return
      set({
        ...redrawn({ expandedGroups: new Set([...expandedGroups, id]) }),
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
      const { focusedIds } = get()
      const shown = selectShownComparison(get())
      if (shown === null) return
      const groupOf = new Map(
        affectedGroups(shown).flatMap(({ id, members }) =>
          members.map((member) => [member, id] as const),
        ),
      )
      set({
        ...redrawn({ expandedGroups: new Set() }),
        // Focus then shows the whole group of each entity it showed.
        focusedIds: focusedIds && [...new Set(focusedIds.map((name) => groupOf.get(name) ?? name))],
      })
    },
  }
}
