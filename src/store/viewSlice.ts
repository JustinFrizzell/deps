import type { StateCreator } from 'zustand'
import type { AppState } from './index'

export type TraceMode = 'upstream' | 'downstream' | 'connected'

export interface ViewSlice {
  selectedId: string | null
  traceMode: TraceMode | null
  searchQuery: string
  hoveredId: string | null
  card: { locked: boolean; visible: boolean }
  editorOpen: boolean
  setEditorOpen(open: boolean): void
}

export const createViewSlice: StateCreator<AppState, [], [], ViewSlice> = (set) => ({
  selectedId: null,
  traceMode: null,
  searchQuery: '',
  hoveredId: null,
  card: { locked: false, visible: false },
  editorOpen: false,
  setEditorOpen: (open) => set({ editorOpen: open }),
})
