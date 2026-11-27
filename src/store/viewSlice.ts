import type { StateCreator } from 'zustand'
import type { TraceMode } from '@/domain'
import type { AppState } from './index'

export type { TraceMode }

export interface ViewSlice {
  /** The Selected entity: the one the user last clicked. Trace modes act on it. */
  selectedId: string | null
  /** At most one trace mode is on at a time; always null when nothing is selected. */
  traceMode: TraceMode | null
  searchQuery: string
  /** The entity the detail card shows: the last one hovered while the card was unlocked. */
  hoveredId: string | null
  /** Hidden until the first hover; a locked card ignores hovers. */
  card: { locked: boolean; visible: boolean }
  editorOpen: boolean
  setEditorOpen(open: boolean): void
  /** Selects an entity, keeping the current trace mode. */
  select(id: string): void
  /** Clears the selection and turns the trace off. */
  clearSelection(): void
  /** Turns a trace mode on (replacing any other) or off with null. Ignored with no selection. */
  setTraceMode(mode: TraceMode | null): void
  /** Shows the entity on the detail card, unless the card is locked. */
  hover(id: string): void
  setCardLocked(locked: boolean): void
  /** Hides the detail card and unlocks it until the next hover. */
  closeCard(): void
  setSearchQuery(query: string): void
}

export const createViewSlice: StateCreator<AppState, [], [], ViewSlice> = (set) => ({
  selectedId: null,
  traceMode: null,
  searchQuery: '',
  hoveredId: null,
  card: { locked: false, visible: false },
  editorOpen: false,
  setEditorOpen: (open) => set({ editorOpen: open }),
  select: (selectedId) => set({ selectedId }),
  clearSelection: () => set({ selectedId: null, traceMode: null }),
  setTraceMode: (traceMode) => set((state) => (state.selectedId === null ? {} : { traceMode })),
  hover: (hoveredId) =>
    set((state) =>
      state.card.locked ? {} : { hoveredId, card: { locked: false, visible: true } },
    ),
  setCardLocked: (locked) => set((state) => ({ card: { ...state.card, locked } })),
  closeCard: () => set({ card: { locked: false, visible: false } }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
})
