import dagre from '@dagrejs/dagre'

export interface LayoutNode {
  id: string
  width: number
  height: number
}

export interface LayoutEdge {
  source: string
  target: string
}

export interface LayoutInput {
  nodes: LayoutNode[]
  edges: LayoutEdge[]
}

/** Node centres in model coordinates, keyed by node id. */
export type Positions = Record<string, { x: number; y: number }>

/**
 * Above this many entities (Undocumented entities included) dagre's `network-simplex` ranker
 * takes 10+ seconds, so `tight-tree` is used instead and a progress overlay is shown (#11).
 */
export const LARGE_LAYOUT_THRESHOLD = 500

export type Ranker = 'network-simplex' | 'tight-tree'

export function isLargeLayout(entityCount: number): boolean {
  return entityCount > LARGE_LAYOUT_THRESHOLD
}

export function rankerFor(entityCount: number): Ranker {
  return isLargeLayout(entityCount) ? 'tight-tree' : 'network-simplex'
}

/** Lays out a graph left to right. Slow for large graphs, so call `layout` from the page. */
export function dagreLayout({ nodes, edges }: LayoutInput): Positions {
  const graph = new dagre.graphlib.Graph({ multigraph: true, compound: true })
  graph.setGraph({ rankdir: 'LR', ranker: rankerFor(nodes.length), nodesep: 24, ranksep: 80 })
  for (const { id, width, height } of nodes) graph.setNode(id, { width, height })
  edges.forEach(({ source, target }, i) => {
    graph.setEdge(source, target, { minlen: 1, weight: 1 }, String(i))
  })
  dagre.layout(graph)
  const positions: Positions = {}
  for (const { id } of nodes) {
    const { x, y } = graph.node(id)
    positions[id] = { x, y }
  }
  return positions
}
