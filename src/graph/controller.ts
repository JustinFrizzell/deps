import { createContext, useContext } from 'react'
import type { ExportPngOptions, GraphExportBounds } from './exportPng'

/** The only way features drive the graph (ADR 0002). */
export interface GraphController {
  fit(): void
  zoomBy(factor: number): void
  centre(id: string): void
  exportBounds(): GraphExportBounds | null
  exportPng(options: ExportPngOptions): Promise<Blob | null>
}

export interface GraphContextValue {
  controller: GraphController
  /** Plugs in the live controller; returns the unregister function. Used by useCytoscape. */
  register(implementation: GraphController): () => void
}

export const GraphContext = createContext<GraphContextValue | null>(null)

function useGraphContext() {
  const value = useContext(GraphContext)
  if (!value) throw new Error('Graph hooks must be used inside <GraphProvider>')
  return value
}

export function useGraphController(): GraphController {
  return useGraphContext().controller
}

export function useRegisterGraphController() {
  return useGraphContext().register
}

/** A stable controller that forwards to whichever Cytoscape instance is currently registered. */
export function createGraphContextValue(): GraphContextValue {
  let live: GraphController | null = null
  return {
    controller: {
      fit: () => live?.fit(),
      zoomBy: (factor) => live?.zoomBy(factor),
      centre: (id) => live?.centre(id),
      exportBounds: () => live?.exportBounds() ?? null,
      exportPng: (options) => live?.exportPng(options) ?? Promise.resolve(null),
    },
    register: (implementation) => {
      live = implementation
      return () => {
        if (live === implementation) live = null
      }
    },
  }
}
