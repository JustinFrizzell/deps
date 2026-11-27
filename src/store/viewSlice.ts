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
  hoveredId: string | null
  card: { locked: boolean; visible: boolean }
  editorOpen: boolean
  setEditorOpen(open: boolean): void
  /** Selects an entity, keeping the current trace mode. */
  select(id: string): void
  /** Clears the selection and turns the trace off. */
  clearSelection(): void
  /** Turns a trace mode on (replacing any other) or off with null. Ignored with no selection. */
  setTraceMode(mode: TraceMode | null): void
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
  setSearchQuery: (searchQuery) => set({ searchQuery }),
})
