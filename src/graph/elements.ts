import {
  colourFor,
  dependencyKey,
  displayName,
  type ColourRule,
  type Dependency,
  type Graph,
  type GraphEntity,
  type Mark,
  type PaletteColour,
} from '@/domain'
import { arcFor, type NodeBox } from './arcs'
import type { ElementDefinition } from './cytoscape'
import type { Positions } from './dagreLayout'
import { placeSymbols } from './symbols'
import type { MarkTokens, ThemeTokens } from './themeTokens'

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
  /** The block at the right of a changed entity's card, with its mark's symbol. */
  badge: 26,
  cornerRadius: 6,
  minWidth: 200,
  maxWidth: 300,
  /** A collapsed group's node is a pill, only as wide as its count needs. */
  groupPaddingX: 24,
}

const MAX_TEXT_WIDTH = NODE.maxWidth - NODE.paddingX * 2 - NODE.stripe

/** What a node's layout depends on: its label and size. */
export interface NodeCard {
  id: string
  label: string
  width: number
  height: number
  fontSize: number
  /** Set on a changed entity in a Comparison. */
  mark?: Mark
  /** Set on a collapsed group: the entities in it. */
  members?: readonly string[]
}

/** What a node looks like under the current theme and Colour rules. */
export interface NodeAppearance {
  /** The Palette colour from the first matching Colour rule, or null. */
  colour: PaletteColour | null
  /** The stripe's colour as rgb(), for the test handle. */
  stripeColour: string
  /** SVG data URI for the card's left colour stripe. */
  stripe: string
  /** The stripe and the mark's badge, for a changed entity in a Comparison. */
  markedImages?: string[]
}

export type NodeData = NodeCard & NodeAppearance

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
  const d = `M${r},0 H${w} V${h} H${r} A${r},${r} 0 0 1 0,${h - r} V${r} A${r},${r} 0 0 1 ${r},0 Z`
  return svgUri(w, h, `<path d="${d}" fill="${colour}"/>`)
}

function svgUri(width: number, height: number, content: string) {
  const scale = 4
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width * scale}" height="${height * scale}" viewBox="0 0 ${width} ${height}">${content}</svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

/** Each symbol as strokes around 0,0. Text in an image can't use the page's fonts. */
const SYMBOL_PATHS: Record<Mark, string> = {
  added: 'M-7,0 H7 M0,-7 V7',
  removed: 'M-7,0 H7',
  altered: 'M-7,2.5 C-5,-4 -2.5,-4 0,0 S5,4 7,-2.5',
}

/**
 * The block that marks a changed entity, at the opposite end of the card from the Palette colour's
 * stripe and much wider, so they can't be confused. An image, so its symbol shows at every zoom.
 */
function badge(mark: Mark, { line, symbol }: MarkTokens) {
  const w = NODE.badge
  const h = NODE.height
  const r = NODE.cornerRadius
  const d = `M0,0 H${w - r} A${r},${r} 0 0 1 ${w},${r} V${h - r} A${r},${r} 0 0 1 ${w - r},${h} H0 Z`
  return svgUri(
    w,
    h,
    `<path d="${d}" fill="${line}"/><path transform="translate(${w / 2} ${h / 2})" d="${SYMBOL_PATHS[mark]}" fill="none" stroke="${symbol}" stroke-width="3" stroke-linecap="round"/>`,
  )
}

/**
 * Per-node data that depends on the theme or Colour rules; refreshed on restyle without
 * re-laying out.
 */
export function nodeAppearance(
  { id, mark, members }: Pick<NodeCard, 'id' | 'mark' | 'members'>,
  tokens: ThemeTokens,
  colourRules: readonly ColourRule[],
): NodeAppearance {
  // Colour rules are for entities, and a group's id contains some of their names.
  const colour = members ? null : colourFor(id, colourRules)
  const stripeColour = colour ? tokens.palette[colour] : tokens.border
  const image = stripe(stripeColour)
  return {
    colour,
    stripeColour,
    stripe: image,
    ...(mark && { markedImages: [image, badge(mark, tokens.marks[mark])] }),
  }
}

export function nodeCard(
  { name, mark, group }: GraphEntity,
  fileExtensions: readonly string[],
): NodeCard {
  if (group) {
    const label = `${group.members.length} Affected`
    return {
      id: name,
      label,
      width: Math.ceil(textWidth(label, 600, NODE.fontSize) + NODE.groupPaddingX * 2),
      height: NODE.height,
      fontSize: NODE.fontSize,
      members: group.members,
    }
  }
  const { displayName: labelText } = displayName(name, fileExtensions)
  const label = truncateLeading(labelText, MAX_TEXT_WIDTH, NODE.fontSize)
  const badgeWidth = mark ? NODE.badge : 0
  const naturalWidth = Math.ceil(
    textWidth(label, 600, NODE.fontSize) + NODE.paddingX * 2 + NODE.stripe + badgeWidth,
  )
  return {
    id: name,
    label,
    width: Math.min(NODE.maxWidth + badgeWidth, Math.max(NODE.minWidth, naturalWidth)),
    height: NODE.height,
    fontSize: NODE.fontSize,
    ...(mark && { mark }),
  }
}

export interface EdgeData {
  id: string
  source: string
  target: string
  mark?: Dependency['mark']
  /** How far the edge is bent, if it is. */
  arc?: number
}

/** The id of the element that draws an edge's symbol. An entity's name can't start with a space. */
export const symbolId = (edgeId: string) => ` symbol of ${edgeId}`

export function toElements(
  graph: Graph,
  nodes: NodeData[],
  positions: Positions,
): ElementDefinition[] {
  const undocumented = new Set(graph.entities.filter((e) => e.undocumented).map((e) => e.name))
  const muted = new Set(graph.entities.filter((e) => e.muted).map((e) => e.name))
  const boxes = new Map<string, NodeBox>(
    nodes.map((node) => [node.id, { ...node, ...positions[node.id]! }]),
  )
  const boxList = [...boxes.values()]
  // Only a condensed graph has these, so an ordinary graph is drawn as it always was.
  const mayBend = graph.entities.some((e) => e.mark || e.group)
  const edges = graph.dependencies.map((dependency): EdgeData => {
    const { upstream, downstream, mark } = dependency
    const arc = mayBend ? arcFor(boxes.get(upstream)!, boxes.get(downstream)!, boxList) : null
    return {
      id: dependencyKey(dependency),
      source: upstream,
      target: downstream,
      ...(mark && { mark }),
      ...(arc !== null && { arc }),
    }
  })
  const symbols = placeSymbols(edges, boxes)
  return [
    ...nodes.map((data) => ({
      group: 'nodes' as const,
      data,
      position: positions[data.id],
      classes: [
        ...(undocumented.has(data.id) ? ['undocumented'] : []),
        ...(muted.has(data.id) ? ['muted'] : []),
      ],
    })),
    ...edges.map((data) => ({ group: 'edges' as const, data })),
    // Edges of their own, so that they are drawn over every line. A line can't cover them then.
    ...edges
      .filter(({ mark }) => mark)
      .map(({ id, mark, ...edge }) => ({
        group: 'edges' as const,
        data: {
          ...edge,
          id: symbolId(id),
          symbolOf: id,
          symbol: mark,
          symbolOffset: symbols.get(id)!,
        },
      })),
  ]
}
