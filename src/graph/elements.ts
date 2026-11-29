import {
  colourFor,
  DEFAULT_SETTINGS,
  displayName,
  type ColourRule,
  type Graph,
  type NodeSize,
  type PaletteColour,
} from '@/domain'
import type { ElementDefinition } from './cytoscape'
import type { Positions } from './layout'
import type { ThemeTokens } from './themeTokens'

export const FONT_FAMILY = 'Geist Variable, sans-serif'

export const NODE = { lineHeight: 1.35, stripe: 10 }

const SIZES: Record<NodeSize, { fontSize: number; paddingX: number; paddingY: number }> = {
  small: { fontSize: 10, paddingX: 10, paddingY: 7 },
  medium: { fontSize: 12, paddingX: 14, paddingY: 10 },
  large: { fontSize: 15, paddingX: 18, paddingY: 13 },
}

export interface NodeData {
  id: string
  label: string
  width: number
  height: number
  fontSize: number
  /** The Palette colour from the first matching Colour rule, or null. */
  colour: PaletteColour | null
  /** The stripe's colour as rgb(), for the test handle. */
  stripeColour: string
  /** SVG data URI for the card's left colour stripe. */
  stripe: string
}

let measureContext: CanvasRenderingContext2D | null = null

function textWidth(text: string, weight: number, fontSize: number) {
  measureContext ??= document.createElement('canvas').getContext('2d')!
  measureContext.font = `${weight} ${fontSize}px ${FONT_FAMILY}`
  return measureContext.measureText(text).width
}

function stripe(colour: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"><rect width="1" height="1" fill="${colour}"/></svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

/**
 * Per-node data that depends on the theme or Colour rules; refreshed on restyle without
 * re-laying out.
 */
export function nodeAppearance(
  name: string,
  tokens: ThemeTokens,
  colourRules: readonly ColourRule[],
): Pick<NodeData, 'colour' | 'stripeColour' | 'stripe'> {
  const colour = colourFor(name, colourRules)
  const stripeColour = colour ? tokens.palette[colour] : tokens.border
  return { colour, stripeColour, stripe: stripe(stripeColour) }
}

/** Settings that change a node's label or size, and so need a fresh layout. */
export interface LayoutSettings {
  nodeSize: NodeSize
  fileExtensions: readonly string[]
}

export function nodeData(
  name: string,
  tokens: ThemeTokens,
  {
    nodeSize,
    fileExtensions,
    colourRules,
  }: LayoutSettings & { colourRules: readonly ColourRule[] } = DEFAULT_SETTINGS,
): NodeData {
  const size = SIZES[nodeSize]
  const parts = displayName(name, fileExtensions)
  const lines = parts.namespace ? [parts.displayName, parts.namespace] : [parts.displayName]
  const width = Math.max(...lines.map((line) => textWidth(line, 600, size.fontSize)))
  return {
    id: name,
    label: lines.join('\n'),
    width: Math.ceil(width + size.paddingX * 2 + NODE.stripe),
    height: Math.ceil(lines.length * size.fontSize * NODE.lineHeight + size.paddingY * 2),
    fontSize: size.fontSize,
    ...nodeAppearance(name, tokens, colourRules),
  }
}

/** Unambiguous for any names, including ones that contain `->`. */
export const edgeId = (upstream: string, downstream: string) =>
  JSON.stringify([upstream, downstream])

export function toElements(
  graph: Graph,
  nodes: NodeData[],
  positions: Positions,
): ElementDefinition[] {
  const undocumented = new Set(graph.entities.filter((e) => e.undocumented).map((e) => e.name))
  return [
    ...nodes.map((data) => ({
      group: 'nodes' as const,
      data,
      position: positions[data.id],
      classes: undocumented.has(data.id) ? ['undocumented'] : [],
    })),
    ...graph.dependencies.map(({ upstream, downstream }) => ({
      group: 'edges' as const,
      data: { id: edgeId(upstream, downstream), source: upstream, target: downstream },
    })),
  ]
}
