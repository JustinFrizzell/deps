import { DEFAULT_FILE_EXTENSIONS, displayName, type Graph } from '@/domain'
import type { ElementDefinition } from './cytoscape'
import type { Positions } from './layout'
import type { ThemeTokens } from './themeTokens'

export const FONT_FAMILY = 'Geist Variable, sans-serif'

const NODE = { fontSize: 12, lineHeight: 1.35, paddingX: 14, paddingY: 10, stripe: 5 }

export interface NodeData {
  id: string
  label: string
  width: number
  height: number
  /** SVG data URI for the card's left colour stripe. */
  stripe: string
}

let measureContext: CanvasRenderingContext2D | null = null

function textWidth(text: string, weight: number) {
  measureContext ??= document.createElement('canvas').getContext('2d')!
  measureContext.font = `${weight} ${NODE.fontSize}px ${FONT_FAMILY}`
  return measureContext.measureText(text).width
}

function stripe(colour: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1" fill="${colour}"/></svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

/** Per-node data that depends on the theme; refreshed on restyle without re-laying out. */
export function nodeAppearance(tokens: ThemeTokens): Pick<NodeData, 'stripe'> {
  return { stripe: stripe(tokens.border) }
}

export function nodeData(
  name: string,
  tokens: ThemeTokens,
  fileExtensions: readonly string[] = DEFAULT_FILE_EXTENSIONS,
): NodeData {
  const parts = displayName(name, fileExtensions)
  const lines = parts.namespace ? [parts.displayName, parts.namespace] : [parts.displayName]
  const width = Math.max(...lines.map((line) => textWidth(line, 600)))
  return {
    id: name,
    label: lines.join('\n'),
    width: Math.ceil(width + NODE.paddingX * 2 + NODE.stripe),
    height: Math.ceil(lines.length * NODE.fontSize * NODE.lineHeight + NODE.paddingY * 2),
    ...nodeAppearance(tokens),
  }
}

export const edgeId = (upstream: string, downstream: string) => `${upstream}->${downstream}`

export function toElements(
  graph: Graph,
  nodes: NodeData[],
  positions: Positions,
): ElementDefinition[] {
  return [
    ...nodes.map((data) => ({ group: 'nodes' as const, data, position: positions[data.id] })),
    ...graph.dependencies.map(({ upstream, downstream }) => ({
      group: 'edges' as const,
      data: { id: edgeId(upstream, downstream), source: upstream, target: downstream },
    })),
  ]
}

export const NODE_STYLE = NODE
