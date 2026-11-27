import { displayName } from './displayName'
import { trace } from './trace'
import type { Document, Graph, Json } from './types'

/** Everything the detail card shows about one entity. */
export interface EntityDetails {
  name: string
  namespace: string
  displayName: string
  /** Named only in some entity's dependencies, with no entry of its own. */
  undocumented: boolean
  description?: string
  /** Direct dependencies, in document order. */
  dependsOn: string[]
  /** Direct dependents, in document order. */
  usedBy: string[]
  /** Upstream and Downstream entities, transitively, excluding the entity itself. */
  upstreamCount: number
  downstreamCount: number
  /** Extra properties flattened to dotted keys, each with its value as JSON. */
  properties: [key: string, value: string][]
}

const KNOWN_KEYS = new Set(['name', 'dependencies', 'description'])

function flatten(prefix: string, value: Json, rows: [string, string][]) {
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    const entries = Object.entries(value)
    if (entries.length > 0) {
      for (const [key, inner] of entries) flatten(`${prefix}.${key}`, inner, rows)
      return
    }
  }
  rows.push([prefix, JSON.stringify(value)])
}

export function entityDetails(
  document: Document | null,
  graph: Graph,
  name: string,
  fileExtensions: readonly string[],
): EntityDetails | null {
  const dependsOn = graph.dependencies.filter((d) => d.downstream === name).map((d) => d.upstream)
  const usedBy = graph.dependencies.filter((d) => d.upstream === name).map((d) => d.downstream)
  const graphEntity = graph.entities.find((e) => e.name === name)
  if (!graphEntity && dependsOn.length === 0 && usedBy.length === 0) return null

  // trace() only follows entities the graph lists, so make sure this one is among them.
  const traceable = graphEntity ? graph : { ...graph, entities: [...graph.entities, { name }] }
  const count = (mode: 'upstream' | 'downstream') => trace(traceable, name, mode).entities.size - 1

  const entity = document?.entities.find((e) => e.name === name)
  const properties: [string, string][] = []
  for (const [key, value] of Object.entries(entity ?? {})) {
    if (!KNOWN_KEYS.has(key) && value !== undefined) flatten(key, value, properties)
  }
  const description = entity?.description ?? graphEntity?.description
  return {
    name,
    ...displayName(name, fileExtensions),
    undocumented: !entity,
    ...(description === undefined ? {} : { description }),
    dependsOn,
    usedBy,
    upstreamCount: count('upstream'),
    downstreamCount: count('downstream'),
    properties,
  }
}
