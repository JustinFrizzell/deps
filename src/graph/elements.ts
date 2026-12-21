import {
  colourFor,
  DEFAULT_SETTINGS,
  displayName,
  type ColourRule,
  type Graph,
  type PaletteColour,
} from '@/domain'
import type { ElementDefinition } from './cytoscape'
import type { Positions } from './dagreLayout'
import type { ThemeTokens } from './themeTokens'

export const FONT_FAMILY = 'Geist Variable, sans-serif'

const NODE_FONT_SIZE = 12
const NODE_LINE_HEIGHT = 1.35
const NODE_PADDING_Y = 15

export const NODE = {
  fontSize: NODE_FONT_SIZE,
  lineHeight: NODE_LINE_HEIGHT,
  paddingX: 14,
  paddingY: NODE_PADDING_Y,
  height: Math.ceil(NODE_FONT_SIZE * NODE_LINE_HEIGHT + NODE_PADDING_Y * 2),
  stripe: 10,
  cornerRadius: 6,
  minWidth: 200,
  maxWidth: 300,
}

const MAX_TEXT_WIDTH = NODE.maxWidth - NODE.paddingX * 2 - NODE.stripe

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

function truncateLeading(text: string, maxWidth: number, fontSize: number): string {
  if (textWidth(text, 600, fontSize) <= maxWidth) return text
  const ellipsis = '…'
  if (textWidth(ellipsis, 600, fontSize) >= maxWidth) return ellipsis
  for (let i = 1; i < text.length; i++) {
    const suffix = text.slice(i).replace(/^ +/, '')
    if (!suffix) return ellipsis
    const candidate = ellipsis + suffix
    if (textWidth(candidate, 600, fontSize) <= maxWidth) return candidate
  }
  return ellipsis
}

// Cytoscape 3.35's drawOutline() overwrites rs.pathCache with the expanded outline path,
// so background-clip: 'node' stops clipping to the rounded card corners on selected nodes.
// Rounding the stripe's left corners in the SVG itself keeps it flush with the card.
function stripe(colour: string) {
  const w = NODE.stripe
  const h = NODE.height
  const r = NODE.cornerRadius
  const scale = 4
  const d = `M${r},0 H${w} V${h} H${r} A${r},${r} 0 0 1 0,${h - r} V${r} A${r},${r} 0 0 1 ${r},0 Z`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w * scale}" height="${h * scale}" viewBox="0 0 ${w} ${h}"><path d="${d}" fill="${colour}"/></svg>`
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
  fileExtensions: readonly string[]
}

export function nodeData(
  name: string,
  tokens: ThemeTokens,
  {
    fileExtensions,
    colourRules,
  }: LayoutSettings & { colourRules: readonly ColourRule[] } = DEFAULT_SETTINGS,
): NodeData {
  const { displayName: labelText } = displayName(name, fileExtensions)
  const label = truncateLeading(labelText, MAX_TEXT_WIDTH, NODE.fontSize)
  const naturalWidth = Math.ceil(
    textWidth(label, 600, NODE.fontSize) + NODE.paddingX * 2 + NODE.stripe,
  )
  return {
    id: name,
    label,
    width: Math.min(NODE.maxWidth, Math.max(NODE.minWidth, naturalWidth)),
    height: NODE.height,
    fontSize: NODE.fontSize,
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
