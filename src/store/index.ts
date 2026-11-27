import { create } from 'zustand'
import { createDocumentSlice, type DocumentSlice } from './documentSlice'
import { createPreferencesSlice, type PreferencesSlice } from './preferencesSlice'
import { createViewSlice, type ViewSlice } from './viewSlice'

export type AppState = DocumentSlice & ViewSlice & PreferencesSlice

export const useAppStore = create<AppState>()((...args) => ({
  ...createDocumentSlice(...args),
  ...createViewSlice(...args),
  ...createPreferencesSlice(...args),
}))

// However the graph is replaced (Apply, Reset to original), keep the selection only if the
// entity still exists.
useAppStore.subscribe((state, previous) => {
  if (state.graph === previous.graph || state.selectedId === null) return
  const id = state.selectedId
  if (!state.graph.entities.some((entity) => entity.name === id)) state.clearSelection()
})

export type { DocumentSlice, PreferencesSlice, ViewSlice }
export type { TraceMode } from './viewSlice'
export { selectResolvedTheme } from './preferencesSlice'
export type { Theme, ThemePreference } from './preferencesSlice'
