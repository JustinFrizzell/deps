// The theme is a browser preference, global to every dep2 file (not part of the Document).
// Kept minimal until the storage wrapper in #25 replaces the direct localStorage access.

export type ThemePreference = 'system' | 'light' | 'dark'
export type Theme = 'light' | 'dark'

const KEY = 'dep2:theme'

export function loadThemePreference(): ThemePreference {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : 'system'
  } catch {
    return 'system'
  }
}

export function saveThemePreference(preference: ThemePreference) {
  try {
    if (preference === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, preference)
  } catch {
    // Storage unavailable: the choice lasts for this page only.
  }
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
