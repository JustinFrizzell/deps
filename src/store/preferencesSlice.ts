import type { StateCreator } from 'zustand'
import type { AppState } from './index'

export type ThemePreference = 'system' | 'light' | 'dark'

export interface PreferencesSlice {
  theme: ThemePreference
}

export const createPreferencesSlice: StateCreator<AppState, [], [], PreferencesSlice> = () => ({
  theme: 'system',
})
