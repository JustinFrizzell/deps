import type { StateCreator } from 'zustand'
import {
  highlightFor,
  visibleGraph,
  type Graph,
  type HighlightInput,
  type TraceMode,
} from '@/domain'
import type { AppState } from './index'

export type { TraceMode }

export type CardEditState = { mode: 'edit'; name: string } | { mode: 'create' } | null

/** In window pixels. */
export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export interface ViewSlice {
  /** The Selected entity: the one the user last clicked. Trace modes act on it. */
  selectedId: string | null
  /** At most one trace mode is on at a time; always null when nothing is selected. */
  traceMode: TraceMode | null
  /** Entity names kept on the canvas in Focus, or null when showing the full graph. */
  focusedIds: readonly string[] | null
  searchQuery: string
  /** The entity or group the card shows: the last one hovered while the card was unlocked. */
  hoveredId: string | null
  /**
   * Where the group that the card shows is, for the card to keep clear of. It is only kept up to date
   * while the pointer is on the group. Null when the card is in its usual place.
   */
  hoveredGroup: { box: Box; underPointer: boolean } | null
  /** Hidden until the first hover; a locked card ignores hovers. */
  card: { locked: boolean; visible: boolean }
  /** Active edit/create state inside the detail card; freezes hover while non-null. */
  cardEdit: CardEditState
  /** Entity pending delete confirmation in DeleteEntityDialog, or null. */
  deleteTarget: string | null
  editorOpen: boolean
  setEditorOpen(open: boolean): void
  /** Selects an entity and ends the search, keeping the current trace mode. */
  select(id: string): void
  /** Clears the selection and turns the trace off. */
  clearSelection(): void
  /** Turns a trace mode on (replacing any other) or off with null. Ignored with no selection. */
  setTraceMode(mode: TraceMode | null): void
  /** Narrows the canvas to the given entities. Clears selection if it is outside the focused set. */
  focus(ids: readonly string[]): void
  /** Returns to the full graph while keeping the current selection and trace mode. */
  exitFocus(): void
  /**
   * Shows the entity on the detail card, unless the card is locked or being edited. A collapsed group
   * comes with its box, so that the card doesn't cover it.
   */
  hover(id: string, groupBox?: Box): void
  /** Updates the box of the group under the pointer, if the card is showing it. */
  moveHoveredGroup(box: Box): void
  /** The pointer has left the group. The card stays where it is, so that it can be reached. */
  leaveGroup(): void
  /** Returns the card to its usual place, from beside a group. */
  releaseCard(): void
  setCardLocked(locked: boolean): void
  /** Opens the detail card on the given entity in edit mode. */
  startEditEntity(name: string): void
  /** Opens the detail card in "New entity" creation mode. */
  startCreateEntity(): void
  /** Exits detail card edit/create mode without closing the card. */
  stopCardEdit(): void
  /** Opens the delete confirmation dialog for the given entity. */
  requestDeleteEntity(name: string): void
  /** Closes the delete confirmation dialog without deleting. */
  clearDeleteEntity(): void
  /** Hides the detail card and unlocks it until the next hover. */
  closeCard(): void
  setSearchQuery(query: string): void
}

export interface FocusTargetInput extends HighlightInput {
  graph: Graph
  focusedIds: readonly string[] | null
}

/**
 * The entity names that clicking Focus would narrow to, or null when Focus should be disabled
 * (nothing highlighted, or the highlighted set is identical to what is already focused).
 */
export function focusTarget({
  graph,
  focusedIds,
  selectedId,
  traceMode,
  searchQuery,
}: FocusTargetInput): string[] | null {
  const activeGraph = visibleGraph(graph, focusedIds)
  const highlighted = highlightFor(activeGraph, { selectedId, traceMode, searchQuery }).emphasis
    ?.entities
  if (!highlighted || highlighted.size === 0) return null
  if (
    focusedIds !== null &&
    highlighted.size === activeGraph.entities.length &&
    activeGraph.entities.every((entity) => highlighted.has(entity.name))
  ) {
    return null
  }
  return [...highlighted]
}

/** The view on startup, which Opening a Document returns to. Every ViewSlice value belongs here. */
export const INITIAL_VIEW = {
  selectedId: null,
  traceMode: null,
  focusedIds: null,
  searchQuery: '',
  hoveredId: null,
  hoveredGroup: null,
  card: { locked: false, visible: false },
  cardEdit: null,
  deleteTarget: null,
  editorOpen: false,
} satisfies Partial<ViewSlice>

export const createViewSlice: StateCreator<AppState, [], [], ViewSlice> = (set) => ({
  ...INITIAL_VIEW,
  setEditorOpen: (open) => set({ editorOpen: open }),
  select: (selectedId) => set({ selectedId, searchQuery: '' }),
  clearSelection: () => set({ selectedId: null, traceMode: null }),
  setTraceMode: (traceMode) => set((state) => (state.selectedId === null ? {} : { traceMode })),
  focus: (ids) =>
    set((state) => {
      if (ids.length === 0) return {}
      const keepSelection = state.selectedId !== null && ids.includes(state.selectedId)
      return keepSelection
        ? { focusedIds: [...ids] }
        : { focusedIds: [...ids], selectedId: null, traceMode: null }
    }),
  exitFocus: () => set({ focusedIds: null }),
  hover: (hoveredId, groupBox) =>
    set((state) =>
      state.card.locked || state.cardEdit !== null
        ? {}
        : {
            hoveredId,
            hoveredGroup: groupBox ? { box: groupBox, underPointer: true } : null,
            card: { locked: false, visible: true },
          },
    ),
  moveHoveredGroup: (box) =>
    set(({ hoveredGroup, card }) =>
      hoveredGroup?.underPointer && !card.locked ? { hoveredGroup: { ...hoveredGroup, box } } : {},
    ),
  leaveGroup: () =>
    set(({ hoveredGroup }) =>
      hoveredGroup ? { hoveredGroup: { ...hoveredGroup, underPointer: false } } : {},
    ),
  releaseCard: () => set({ hoveredGroup: null }),
  setCardLocked: (locked) => set((state) => ({ card: { ...state.card, locked } })),
  startEditEntity: (name) =>
    set((state) => ({
      hoveredId: name,
      card: { locked: state.card.locked, visible: true },
      cardEdit: { mode: 'edit', name },
    })),
  startCreateEntity: () =>
    set((state) => ({
      card: { locked: state.card.locked, visible: true },
      cardEdit: { mode: 'create' },
    })),
  stopCardEdit: () => set({ cardEdit: null }),
  requestDeleteEntity: (deleteTarget) => set({ deleteTarget }),
  clearDeleteEntity: () => set({ deleteTarget: null }),
  closeCard: () => set({ card: { locked: false, visible: false }, cardEdit: null }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
})
