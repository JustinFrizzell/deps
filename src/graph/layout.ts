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
