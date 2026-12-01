import type { StateCreator } from 'zustand'
import { matchEntities, subgraph, trace, type Graph, type TraceMode } from '@/domain'
import type { AppState } from './index'

export type { TraceMode }

export interface ViewSlice {
  /** The Selected entity: the one the user last clicked. Trace modes act on it. */
  selectedId: string | null
  /** At most one trace mode is on at a time; always null when nothing is selected. */
  traceMode: TraceMode | null
  /** Entity names kept on the canvas in Focus, or null when showing the full graph. */
  focusedIds: readonly string[] | null
  searchQuery: string
  /** The entity the detail card shows: the last one hovered while the card was unlocked. */
  hoveredId: string | null
  /** Hidden until the first hover; a locked card ignores hovers. */
  card: { locked: boolean; visible: boolean }
  editorOpen: boolean
  setEditorOpen(open: boolean): void
  /** Selects an entity, keeping the current trace mode. */
  select(id: string): void
  /** Clears the selection, turns the trace off, and exits Focus. */
  clearSelection(): void
  /** Turns a trace mode on (replacing any other) or off with null. Ignored with no selection. */
  setTraceMode(mode: TraceMode | null): void
  /** Narrows the canvas to the given entities. Ignored if empty. */
  focus(ids: readonly string[]): void
  /** Returns to the full graph while keeping the current selection and trace mode. */
  exitFocus(): void
  /** Shows the entity on the detail card, unless the card is locked. */
  hover(id: string): void
  setCardLocked(locked: boolean): void
  /** Hides the detail card and unlocks it until the next hover. */
  closeCard(): void
  setSearchQuery(query: string): void
}

/**
 * The entity names that clicking Focus would narrow to, or null when Focus should be disabled
 * (nothing highlighted, or the highlighted set is identical to what is already focused).
 */
export function focusTarget(
  graph: Graph,
  focusedIds: readonly string[] | null,
  selectedId: string | null,
  traceMode: TraceMode | null,
  searchQuery: string,
): string[] | null {
  const visibleGraph = focusedIds ? subgraph(graph, new Set(focusedIds)) : graph
  let highlighted: ReadonlySet<string> | null = null
  if (searchQuery.trim() !== '') {
    highlighted = new Set(matchEntities(visibleGraph, searchQuery))
  } else if (selectedId !== null && traceMode !== null) {
    highlighted = trace(visibleGraph, selectedId, traceMode).entities
  }
  if (highlighted === null || highlighted.size === 0) return null
  if (
    focusedIds !== null &&
    highlighted.size === visibleGraph.entities.length &&
    visibleGraph.entities.every((entity) => highlighted.has(entity.name))
  ) {
    return null
  }
  return [...highlighted]
}

export const createViewSlice: StateCreator<AppState, [], [], ViewSlice> = (set) => ({
  selectedId: null,
  traceMode: null,
  focusedIds: null,
  searchQuery: '',
  hoveredId: null,
  card: { locked: false, visible: false },
  editorOpen: false,
  setEditorOpen: (open) => set({ editorOpen: open }),
  select: (selectedId) => set({ selectedId }),
  clearSelection: () => set({ selectedId: null, traceMode: null, focusedIds: null }),
  setTraceMode: (traceMode) => set((state) => (state.selectedId === null ? {} : { traceMode })),
  focus: (ids) => set(ids.length === 0 ? {} : { focusedIds: [...ids] }),
  exitFocus: () => set({ focusedIds: null }),
  hover: (hoveredId) =>
    set((state) =>
      state.card.locked ? {} : { hoveredId, card: { locked: false, visible: true } },
    ),
  setCardLocked: (locked) => set((state) => ({ card: { ...state.card, locked } })),
  closeCard: () => set({ card: { locked: false, visible: false } }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
})
