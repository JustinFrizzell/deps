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

/** How a Comparison marks what changed. An entity that only gained or lost something is altered. */
export type Mark = 'added' | 'removed' | 'altered'

/** Affected entities in a Comparison that have the same causes. */
export interface AffectedGroup {
  /** Never the name of an entity. Depends only on the causes. */
  id: string
  /** The changed entities that reach the members without passing through another changed one. */
  causes: string[]
  members: string[]
}

/** An entity as drawn on the graph, or a collapsed group of Affected ones. */
export interface GraphEntity {
  name: string
  /** Set on a collapsed group, whose `name` is the group's id. */
  group?: AffectedGroup
  description?: string
  /** Set on an Undocumented entity: named only as a dependency, with no entry in `entities`. */
  undocumented?: true
  /** Set on a changed entity in a Comparison. */
  mark?: Mark
  /** Set on a Likely renamed entity in a Comparison: the name it had. */
  renamedFrom?: string
  /** Set on an entity a Comparison draws only to show what a changed Dependency joins. */
  muted?: true
}

/** A directed link from an upstream entity to the entity that depends on it. */
export interface Dependency {
  upstream: string
  downstream: string
  /** Set on a changed Dependency in a Comparison. */
  mark?: 'added' | 'removed'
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
