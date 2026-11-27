import type { StateCreator } from 'zustand'
import {
  DEFAULT_DOCUMENT_TEXT,
  loadDocument,
  type Diagnostic,
  type Document,
  type Graph,
} from '@/domain'
import type { AppState } from './index'

export interface DocumentSlice {
  /** The injected document, or the default document if nothing was injected. */
  originalText: string
  /** The text last applied to the graph. */
  appliedText: string
  document: Document | null
  graph: Graph
  diagnostics: Diagnostic[]
}

export const createDocumentSlice: StateCreator<AppState, [], [], DocumentSlice> = () => {
  const { document, graph, diagnostics } = loadDocument(DEFAULT_DOCUMENT_TEXT)
  return {
    originalText: DEFAULT_DOCUMENT_TEXT,
    appliedText: DEFAULT_DOCUMENT_TEXT,
    document,
    graph,
    diagnostics,
  }
}
