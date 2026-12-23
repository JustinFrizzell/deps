import type { StateCreator } from 'zustand'
import {
  compare,
  condensedGraph,
  hasErrors,
  loadDocument,
  type Comparison,
  type Graph,
  type LoadResult,
} from '@/domain'
import { readInjectedComparison } from '@/platform'
import type { AppState } from './index'

export interface ComparisonSlice {
  /**
   * Whether this file holds both Documents of a Comparison. It is then read-only and leaves Local
   * edits alone, even when the versions can't be compared.
   */
  isComparisonFile: boolean
  /** Null in an ordinary file, and when either version has Validation errors. */
  comparison: Comparison | null
  /** Whether the full "after" graph is drawn, without marks, instead of the condensed one. */
  fullGraph: boolean
  /** Switches between the two. Exits Focus, and closes the card if its entity isn't drawn. */
  setFullGraph(fullGraph: boolean): void
}

interface InjectedComparison {
  afterText: string
  after: LoadResult
  comparison: Comparison | null
}

function loadInjectedComparison(): InjectedComparison | null {
  const texts = readInjectedComparison()
  if (texts === null) return null
  const before = loadDocument(texts.before)
  const after = loadDocument(texts.after)
  const comparable = !hasErrors(before.diagnostics) && !hasErrors(after.diagnostics)
  return {
    afterText: texts.after,
    after,
    comparison: comparable ? compare(before, after) : null,
  }
}

/** The Comparison this file opens with, or null in an ordinary file. Also used by documentSlice. */
export const injectedComparison = loadInjectedComparison()

/**
 * The graph a Comparison file draws. Keep the store's `graph` set to it: search, Trace modes, Focus
 * and the graph adapter all work on that.
 */
export function comparisonGraph({
  comparison,
  after,
  fullGraph,
}: Pick<InjectedComparison, 'comparison' | 'after'> & Pick<ComparisonSlice, 'fullGraph'>): Graph {
  return comparison === null || fullGraph ? after.graph : condensedGraph(comparison)
}

export const createComparisonSlice: StateCreator<AppState, [], [], ComparisonSlice> = (
  set,
  get,
) => ({
  isComparisonFile: injectedComparison !== null,
  comparison: injectedComparison?.comparison ?? null,
  fullGraph: false,
  setFullGraph: (fullGraph) => {
    if (injectedComparison === null) return
    const graph = comparisonGraph({ ...injectedComparison, fullGraph })
    const { hoveredId } = get()
    const keepCard = graph.entities.some((entity) => entity.name === hoveredId)
    set({
      fullGraph,
      graph,
      focusedIds: null,
      ...(keepCard ? {} : { hoveredId: null, card: { locked: false, visible: false } }),
    })
  },
})
