import { useEffect } from 'react'
import { useAppStore } from '@/store'

function isEditable(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  )
}

/**
 * Esc clears the selection or, when nothing is selected, closes the detail card unless it is being
 * edited. Ignored if a dialog, text field or other control already handled it.
 */
export function useEscapeShortcut() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || isEditable(event.target)) return
      const { selectedId, cardEdit, clearSelection, closeCard } = useAppStore.getState()
      if (selectedId !== null) clearSelection()
      else if (cardEdit === null) closeCard()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
