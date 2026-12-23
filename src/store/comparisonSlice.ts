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
}: Pick<InjectedComparison, 'comparison' | 'after'>): Graph {
  return comparison === null ? after.graph : condensedGraph(comparison)
}

export const createComparisonSlice: StateCreator<AppState, [], [], ComparisonSlice> = () => ({
  isComparisonFile: injectedComparison !== null,
  comparison: injectedComparison?.comparison ?? null,
})
