import { create } from 'zustand'
import { hasErrors } from '@/domain'
import { localEdits } from '@/platform'
import { createComparisonSlice, type ComparisonSlice } from './comparisonSlice'
import { createDocumentSlice, type DocumentSlice } from './documentSlice'
import { createOpenSlice, type OpenSlice } from './openSlice'
import { createPreferencesSlice, type PreferencesSlice } from './preferencesSlice'
import { createViewSlice, type ViewSlice } from './viewSlice'

export type AppState = ComparisonSlice & DocumentSlice & OpenSlice & ViewSlice & PreferencesSlice

export const useAppStore = create<AppState>()((...args) => ({
  ...createComparisonSlice(...args),
  ...createDocumentSlice(...args),
  ...createOpenSlice(...args),
  ...createViewSlice(...args),
  ...createPreferencesSlice(...args),
}))

// An applied document with errors (an invalid injection, on open or after Reset to original)
// opens the editor showing them. A Comparison file has no editor.
const openEditorOnErrors = ({ diagnostics, isComparisonFile, setEditorOpen }: AppState) => {
  if (hasErrors(diagnostics) && !isComparisonFile) setEditorOpen(true)
}
openEditorOnErrors(useAppStore.getState())
useAppStore.subscribe((state, previous) => {
  if (state.diagnostics !== previous.diagnostics) openEditorOnErrors(state)
})

// Keep the applied text as this Original document's Local edits, or drop them once it matches.
// Blocked storage has its own warning, so a failed save adds none.
useAppStore.subscribe((state, previous) => {
  if (state.appliedText === previous.appliedText) return
  let saved = true
  if (state.appliedText === state.originalText) localEdits.discard(state.originalText)
  else saved = localEdits.save(state.originalText, state.appliedText)
  const saveWarning = !saved && state.storageAvailable
  if (saveWarning !== state.saveWarning) useAppStore.setState({ saveWarning })
})

// However the graph is replaced (Apply, Reset to original), exit Focus unless the update
// explicitly carried Focus forward (e.g. saveEntity/deleteEntity), and keep the selection only
// if the entity still exists.
useAppStore.subscribe((state, previous) => {
  if (state.graph === previous.graph) return
  if (state.focusedIds !== null && state.focusedIds === previous.focusedIds) state.exitFocus()
  if (state.selectedId === null) return
  const id = state.selectedId
  if (!state.graph.entities.some((entity) => entity.name === id)) state.clearSelection()
})

export type { ComparisonSlice, DocumentSlice, OpenSlice, PreferencesSlice, ViewSlice }
export { selectShownComparison } from './comparisonSlice'
export { focusTarget, type Box, type CardEditState, type TraceMode } from './viewSlice'
export { selectCanEditDocument, selectHasLocalEdits } from './documentSlice'
export { selectResolvedTheme } from './preferencesSlice'
export type { Theme, ThemePreference } from './preferencesSlice'
