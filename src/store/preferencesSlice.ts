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
}

export const createPreferencesSlice: StateCreator<AppState, [], [], PreferencesSlice> = (set) => ({
  theme: loadThemePreference(),
  systemTheme: systemTheme(),
  storageAvailable: storage.available,
  setTheme: (theme) => {
    saveThemePreference(theme)
    set({ theme })
  },
  setSystemTheme: (systemTheme) => set({ systemTheme }),
})

/** The theme actually shown: the user's choice, or the OS preference. */
export const selectResolvedTheme = (state: PreferencesSlice): Theme =>
  state.theme === 'system' ? state.systemTheme : state.theme
