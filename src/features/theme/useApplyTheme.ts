import { useEffect, useLayoutEffect } from 'react'
import { onSystemThemeChange } from '@/platform'
import { selectResolvedTheme, useAppStore } from '@/store'

/**
 * Puts the resolved theme on <html> and tracks the OS preference. A layout effect, so the
 * `.dark` tokens are in place before the graph adapter's restyle effect reads them.
 */
export function useApplyTheme() {
  const theme = useAppStore(selectResolvedTheme)
  const setSystemTheme = useAppStore((s) => s.setSystemTheme)

  useLayoutEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', theme === 'dark')
    root.style.colorScheme = theme
  }, [theme])

  useEffect(() => onSystemThemeChange(setSystemTheme), [setSystemTheme])
}
