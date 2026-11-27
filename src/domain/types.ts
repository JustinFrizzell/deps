import type { Settings } from './settings'

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json }

export interface Entity {
  name: string
  dependencies: string[]
  description?: string
  [key: string]: Json | undefined
}

export interface Document {
  entities: Entity[]
  settings?: { [key: string]: Json }
  [key: string]: Json | Entity[] | undefined
}

/** An entity as drawn on the graph. */
export interface GraphEntity {
  name: string
  description?: string
  /** True for an Undocumented entity: named only as a dependency, with no entry in `entities`. */
  undocumented: boolean
}

/** A directed link from an upstream entity to the entity that depends on it. */
export interface Dependency {
  upstream: string
  downstream: string
}

export interface Graph {
  entities: GraphEntity[]
  dependencies: Dependency[]
}

/** A character range in the document text. */
export interface TextRange {
  offset: number
  length: number
}

export interface Diagnostic {
  severity: 'error' | 'warning'
  message: string
  range: TextRange
}

export interface LoadResult {
  /** The parsed Document, or null when the text has Validation errors. */
  document: Document | null
  graph: Graph
  /** The effective Settings: the defaults when the text has Validation errors. */
  settings: Settings
  /** At most MAX_DIAGNOSTICS diagnostics, errors first, each group in text order. */
  diagnostics: Diagnostic[]
  /** How many more diagnostics there were beyond the cap. */
  omittedDiagnostics: number
}
