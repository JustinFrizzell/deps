import { PALETTE_COLOURS, type Mark, type PaletteColour } from '@/domain'

/** One mark's colours: its lines and badge, the symbol on the badge, and a changed card's fill. */
export interface MarkTokens {
  line: string
  symbol: string
  fill: string
}

/** Theme colours resolved to rgb(), because Cytoscape can't parse oklch() or var(). */
export interface ThemeTokens {
  background: string
  card: string
  foreground: string
  mutedForeground: string
  border: string
  edge: string
  /** The selection ring, traced edges and search match borders. */
  ring: string
  /** Each Palette colour's variant for the current theme. */
  palette: Record<PaletteColour, string>
  /** What a Comparison draws changed entities and Dependencies with. */
  marks: Record<Mark, MarkTokens>
  /** The muted fill of Undocumented entities. */
  undocumentedFill: string
  /** Solid muted colours for faded entities and edges; fading never uses opacity. */
  fadedFill: string
  fadedText: string
  fadedEdge: string
}

let context: CanvasRenderingContext2D | null = null

/** Paints `colour` (any CSS syntax, optionally translucent) over `backdrop` and reads back rgb(). */
function toRgb(colour: string, backdrop: string, alpha = 1): string {
  context ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  context.globalAlpha = 1
  context.fillStyle = backdrop
  context.fillRect(0, 0, 1, 1)
  context.globalAlpha = alpha
  context.fillStyle = colour
  context.fillRect(0, 0, 1, 1)
  const [r, g, b] = context.getImageData(0, 0, 1, 1).data
  return `rgb(${r}, ${g}, ${b})`
}

export function readThemeTokens(root: Element = document.documentElement): ThemeTokens {
  const styles = getComputedStyle(root)
  const token = (name: string) => styles.getPropertyValue(`--${name}`).trim()
  const background = toRgb(token('background'), 'white')
  const card = toRgb(token('card'), background)
  const markTokens = (mark: Mark): MarkTokens => ({
    line: toRgb(token(`mark-${mark}`), background),
    symbol: toRgb(token(`mark-${mark}-symbol`), background),
    fill: toRgb(token(`mark-${mark}`), card, 0.2),
  })
  return {
    background,
    card,
    foreground: toRgb(token('foreground'), background),
    mutedForeground: toRgb(token('muted-foreground'), background),
    border: toRgb(token('border'), background),
    edge: toRgb(token('muted-foreground'), background, 0.6),
    palette: Object.fromEntries(
      PALETTE_COLOURS.map((colour) => [colour, toRgb(token(`palette-${colour}`), background)]),
    ) as Record<PaletteColour, string>,
    ring: toRgb(token('graph-ring'), background),
    marks: {
      added: markTokens('added'),
      removed: markTokens('removed'),
      altered: markTokens('altered'),
    },
    undocumentedFill: toRgb(token('graph-undocumented'), background),
    fadedFill: toRgb(token('muted'), background, 0.4),
    fadedText: toRgb(token('foreground'), background, 0.18),
    fadedEdge: toRgb(token('foreground'), background, 0.08),
  }
}
