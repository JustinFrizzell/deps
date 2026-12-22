import { useGraphController } from '@/graph'
import { useAppStore } from '@/store'

/**
 * The store's two ways to open a Document, each also fitting the graph once it has opened. Redrawing
 * fits it anyway, but opening the graph already shown doesn't redraw it.
 */
export function useOpenDocument() {
  const graph = useGraphController()
  const openDocument = useAppStore((s) => s.openDocument)
  const confirmOpen = useAppStore((s) => s.confirmOpen)
  return {
    openDocument: (text: string) => {
      if (openDocument(text)) graph.fit()
    },
    confirmOpen: () => {
      confirmOpen()
      graph.fit()
    },
  }
}
