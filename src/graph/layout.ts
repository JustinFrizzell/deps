import { cytoscape } from './cytoscape'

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

/** Node centres in model coordinates, keyed by node id. */
export type Positions = Record<string, { x: number; y: number }>

/**
 * Lays out a graph left to right. Async so the main-thread dagre call can later move to a
 * web worker without changing callers (ADR 0002).
 */
export function layout(input: LayoutInput): Promise<Positions> {
  const cy = cytoscape({
    headless: true,
    styleEnabled: true,
    style: [
      {
        selector: 'node',
        style: { shape: 'rectangle', width: 'data(width)', height: 'data(height)' },
      },
    ],
    elements: [
      ...input.nodes.map((node) => ({ data: node })),
      ...input.edges.map(({ source, target }) => ({ data: { source, target } })),
    ],
  })
  cy.layout({
    name: 'dagre',
    rankDir: 'LR',
    ranker: rankerFor(input.nodes.length),
    nodeSep: 24,
    rankSep: 80,
    animate: false,
    fit: false,
  } as cytoscape.LayoutOptions).run()
  const positions: Positions = {}
  cy.nodes().forEach((node) => {
    positions[node.id()] = { ...node.position() }
  })
  cy.destroy()
  return Promise.resolve(positions)
}
