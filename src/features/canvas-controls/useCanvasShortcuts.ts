import { useEffect } from 'react'
import { useGraphController } from '@/graph'
import { focusTarget, useAppStore, type TraceMode } from '@/store'

export const ZOOM_STEP = 1.25

export const CONTROL_SHORTCUTS = {
  zoomIn: '+',
  zoomOut: '-',
  fit: '0',
  focus: 'F',
} as const

export const TRACE_SHORTCUTS: Record<TraceMode, string> = {
  upstream: 'A',
  downstream: 'D',
  'both-directions': 'W',
  'all-connected': 'S',
}

const TRACE_MODE_BY_KEY: Record<string, TraceMode> = Object.fromEntries(
  Object.entries(TRACE_SHORTCUTS).map(([mode, key]) => [key.toLowerCase(), mode as TraceMode]),
)

function isEditable(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))
  )
}

function isModalOrMenuOpen() {
  return (
    useAppStore.getState().editorOpen ||
    document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"]') !== null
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
        isModalOrMenuOpen()
      ) {
        return
      }

      if (event.key === CONTROL_SHORTCUTS.zoomIn || event.key === '=') {
        event.preventDefault()
        graph.zoomBy(ZOOM_STEP)
        return
      }
      if (event.key === CONTROL_SHORTCUTS.zoomOut) {
        event.preventDefault()
        graph.zoomBy(1 / ZOOM_STEP)
        return
      }
      if (event.key === CONTROL_SHORTCUTS.fit) {
        event.preventDefault()
        graph.fit()
        return
      }

      if (event.shiftKey) return
      const key = event.key.toLowerCase()

      if (key === CONTROL_SHORTCUTS.focus.toLowerCase()) {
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

      const mode = TRACE_MODE_BY_KEY[key]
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
