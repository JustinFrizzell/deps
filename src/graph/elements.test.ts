import { describe, expect, it } from 'vitest'
import { NODE, nodeAppearance } from './elements'
import type { ThemeTokens } from './themeTokens'

const TOKENS: ThemeTokens = {
  background: 'rgb(255, 255, 255)',
  card: 'rgb(255, 255, 255)',
  foreground: 'rgb(15, 23, 42)',
  mutedForeground: 'rgb(100, 116, 139)',
  border: 'rgb(203, 213, 225)',
  ring: 'rgb(37, 99, 235)',
  edge: 'rgb(148, 163, 184)',
  fadedFill: 'rgb(248, 250, 252)',
  fadedText: 'rgb(203, 213, 225)',
  fadedEdge: 'rgb(226, 232, 240)',
  marks: {
    added: { line: 'rgb(0, 128, 0)', symbol: 'rgb(255, 255, 255)', fill: 'rgb(204, 230, 204)' },
    removed: { line: 'rgb(200, 0, 0)', symbol: 'rgb(255, 255, 255)', fill: 'rgb(244, 204, 204)' },
    altered: { line: 'rgb(255, 149, 0)', symbol: 'rgb(0, 0, 0)', fill: 'rgb(255, 234, 204)' },
  },
  undocumentedFill: 'rgb(248, 250, 252)',
  palette: {
    bronze: 'rgb(180, 83, 9)',
    silver: 'rgb(100, 116, 139)',
    gold: 'rgb(202, 138, 4)',
    blue: 'rgb(37, 99, 235)',
    purple: 'rgb(147, 51, 234)',
    teal: 'rgb(13, 148, 136)',
  },
}

describe('nodeAppearance', () => {
  it('shapes the stripe SVG with rounded left corners matching NODE geometry', () => {
    const { stripe } = nodeAppearance({ id: 'lake.gold.orders' }, TOKENS, [
      { match: 'gold', colour: 'gold', enabled: true },
    ])
    const prefix = 'data:image/svg+xml;utf8,'
    expect(stripe.startsWith(prefix)).toBe(true)

    const svg = decodeURIComponent(stripe.slice(prefix.length))
    const { stripe: w, height: h, cornerRadius: r } = NODE
    expect(svg).toContain(`viewBox="0 0 ${w} ${h}"`)
    expect(svg).toContain(
      `d="M${r},0 H${w} V${h} H${r} A${r},${r} 0 0 1 0,${h - r} V${r} A${r},${r} 0 0 1 ${r},0 Z"`,
    )
    expect(svg).toContain(`fill="${TOKENS.palette.gold}"`)
  })
})
