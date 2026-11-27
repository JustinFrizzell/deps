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

export type { DocumentSlice, PreferencesSlice, ViewSlice }
export type { TraceMode } from './viewSlice'
export { selectResolvedTheme } from './preferencesSlice'
export type { Theme, ThemePreference } from './preferencesSlice'
