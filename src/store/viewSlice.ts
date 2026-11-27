import type { StateCreator } from 'zustand'
import type { AppState } from './index'

export type TraceMode = 'upstream' | 'downstream' | 'connected'

export interface ViewSlice {
  selectedId: string | null
  traceMode: TraceMode | null
  searchQuery: string
  hoveredId: string | null
  card: { locked: boolean; visible: boolean }
}

export const createViewSlice: StateCreator<AppState, [], [], ViewSlice> = () => ({
  selectedId: null,
  traceMode: null,
  searchQuery: '',
  hoveredId: null,
  card: { locked: false, visible: false },
})
