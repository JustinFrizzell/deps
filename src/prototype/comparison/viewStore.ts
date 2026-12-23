// PROTOTYPE: what the graph adapter needs to draw a Comparison. Null in the normal app.
import { create } from 'zustand'
import type { Dependency } from '@/domain'
import type { Mark } from './compare'

export interface ComparisonView {
  entityMarks: ReadonlyMap<string, Mark>
  /** Keyed by dependencyKey, which matches the graph's edge ids. */
  dependencyMarks: ReadonlyMap<string, Mark>
  /** Kept at full colour while everything else fades. Null fades nothing. */
  emphasis: { entities: ReadonlySet<string>; dependencies: readonly Dependency[] } | null
  /** Upstream entities drawn muted, only for context. */
  context: ReadonlySet<string>
  /** Nodes standing for several collapsed Affected entities. */
  groups: ReadonlySet<string>
  /** The entities to zoom to, or null for everything drawn. */
  fitTo: ReadonlySet<string> | null
}

export const useComparisonView = create<{ view: ComparisonView | null }>(() => ({ view: null }))

export const SYMBOLS: Record<Mark, string> = { added: '+', removed: '−', altered: '~' }
