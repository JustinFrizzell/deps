import { useEffect } from 'react'
import { useGraphController } from '@/graph'
import { focusTarget, useAppStore, type TraceMode } from '@/store'

export const ZOOM_STEP = 1.25

const TRACE_SHORTCUTS: Record<string, TraceMode> = {
  a: 'upstream',
  d: 'downstream',
  w: 'both-directions',
  s: 'all-connected',
}

function isEditable(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  )
}

function isModalOpen() {
  return (
    useAppStore.getState().editorOpen ||
    document.querySelector('[role="dialog"], [role="alertdialog"]') !== null
  )
}

/** Single-key shortcuts for canvas controls (+, -, 0, F) and Trace modes (A, D, W, S). */
export function useCanvasShortcuts() {
  const graph = useGraphController()

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        isEditable(event.target) ||
        isModalOpen()
      ) {
        return
      }

      if (event.key === '+' || event.key === '=') {
        event.preventDefault()
        graph.zoomBy(ZOOM_STEP)
        return
      }
      if (event.key === '-') {
        event.preventDefault()
        graph.zoomBy(1 / ZOOM_STEP)
        return
      }
      if (event.key === '0') {
        event.preventDefault()
        graph.fit()
        return
      }

      if (event.shiftKey) return
      const key = event.key.toLowerCase()

      if (key === 'f') {
        const state = useAppStore.getState()
        const target = focusTarget({
          graph: state.graph,
          focusedIds: state.focusedIds,
          selectedId: state.selectedId,
          traceMode: state.traceMode,
          searchQuery: state.searchQuery,
        })
        if (target !== null) {
          event.preventDefault()
          state.focus(target)
        } else if (state.focusedIds !== null) {
          event.preventDefault()
          state.exitFocus()
        }
        return
      }

      const mode = TRACE_SHORTCUTS[key]
      if (mode !== undefined) {
        const state = useAppStore.getState()
        if (state.selectedId === null) return
        event.preventDefault()
        state.setTraceMode(state.traceMode === mode ? null : mode)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [graph])
}
