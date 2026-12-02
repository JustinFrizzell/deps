// The theme is a browser preference, global to every deps file (not part of the Document).
import { KEY_PREFIX, storage } from './storage'

export type ThemePreference = 'system' | 'light' | 'dark'
export type Theme = 'light' | 'dark'

const KEY = `${KEY_PREFIX}theme`

export function loadThemePreference(): ThemePreference {
  const value = storage.get(KEY)
  return value === 'light' || value === 'dark' ? value : 'system'
}

export function saveThemePreference(preference: ThemePreference) {
  if (preference === 'system') storage.remove(KEY)
  else storage.set(KEY, preference)
}

const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)')
const themeOf = (query: MediaQueryList): Theme => (query.matches ? 'dark' : 'light')

export function systemTheme(): Theme {
  return themeOf(darkQuery())
}

/** Calls `listener` when the OS light/dark preference changes; returns the unsubscriber. */
export function onSystemThemeChange(listener: (theme: Theme) => void): () => void {
  const query = darkQuery()
  const handle = () => listener(themeOf(query))
  query.addEventListener('change', handle)
  return () => query.removeEventListener('change', handle)
}
