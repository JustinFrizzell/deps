import type { StateCreator } from 'zustand'
import {
  loadThemePreference,
  saveThemePreference,
  storage,
  systemTheme,
  type Theme,
  type ThemePreference,
} from '@/platform'
import type { AppState } from './index'

export type { Theme, ThemePreference }

export interface PreferencesSlice {
  /** The user's choice; 'system' follows the OS. Stored in the browser, not the Document. */
  theme: ThemePreference
  /** The OS light/dark preference, kept current by the theme feature. */
  systemTheme: Theme
  /** False when the browser blocks storage, so nothing survives a reload. */
  storageAvailable: boolean
  setTheme(theme: ThemePreference): void
  setSystemTheme(theme: Theme): void
  /** Deletes all dep2 browser storage and resets the live view to Original document + system theme. */
  clearBrowserData(): void
}

export const createPreferencesSlice: StateCreator<AppState, [], [], PreferencesSlice> = (
  set,
  get,
) => ({
  theme: loadThemePreference(),
  systemTheme: systemTheme(),
  storageAvailable: storage.available,
  setTheme: (theme) => {
    saveThemePreference(theme)
    set({ theme })
  },
  setSystemTheme: (systemTheme) => set({ systemTheme }),
  clearBrowserData: () => {
    get().resetToOriginal()
    get().setTheme('system')
    // Clear after resetting so the Local edits subscription doesn't write an empty index back.
    storage.clearAll()
  },
})

/** The theme actually shown: the user's choice, or the OS preference. */
export const selectResolvedTheme = (state: PreferencesSlice): Theme =>
  state.theme === 'system' ? state.systemTheme : state.theme
