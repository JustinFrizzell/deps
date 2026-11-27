// The theme is a browser preference, global to every dep2 file (not part of the Document).
import { storage } from './storage'

export type ThemePreference = 'system' | 'light' | 'dark'
export type Theme = 'light' | 'dark'

const KEY = 'dep2:theme'

export function loadThemePreference(): ThemePreference {
  const value = storage.get(KEY)
  return value === 'light' || value === 'dark' ? value : 'system'
}

export function saveThemePreference(preference: ThemePreference) {
  if (preference === 'system') storage.remove(KEY)
  else storage.set(KEY, preference)
}

const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)')

export function systemTheme(): Theme {
  return darkQuery().matches ? 'dark' : 'light'
}

/** Calls `listener` when the OS light/dark preference changes; returns the unsubscriber. */
export function onSystemThemeChange(listener: (theme: Theme) => void): () => void {
  const query = darkQuery()
  const handle = () => listener(query.matches ? 'dark' : 'light')
  query.addEventListener('change', handle)
  return () => query.removeEventListener('change', handle)
}
