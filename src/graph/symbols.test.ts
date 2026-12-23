import { describe, expect, it } from 'vitest'
import type { NodeBox } from './arcs'
import type { EdgeData } from './elements'
import { placeSymbols } from './symbols'

const box = (id: string, x: number, y: number): NodeBox => ({ id, x, y, width: 200, height: 50 })
// The cards are 120 apart. Edges between them turn halfway, 60 from each.
const boxes = new Map(
  [box('a', 0, 0), box('b', 0, 100), box('c', 320, 0), box('d', 320, 100)].map((b) => [b.id, b]),
)
/** Places the symbols of edges given as "source target", with their marks. */
const place = (edges: Record<string, EdgeData['mark']>) =>
  placeSymbols(
    Object.entries(edges).map(([id, mark]): EdgeData => {
      const [source, target] = id.split(' ') as [string, string]
      return { id, source, target, mark }
    }),
    boxes,
  )

describe('placeSymbols', () => {
  it('puts the symbol of an edge that shares nothing near its arrow', () => {
    expect([...place({ 'a c': 'added' })]).toEqual([['a c', 100]])
  })

  it('leaves out unmarked edges', () => {
    expect([...place({ 'a c': undefined, 'b d': 'added' }).keys()]).toEqual(['b d'])
  })

  it('keeps symbols off the part that edges into the same entity share', () => {
    const symbols = place({ 'a c': 'added', 'b c': 'removed' })
    expect(symbols.get('a c')!).toBeLessThan(60 - 10)
    // It goes across 60, up 100 and across 60.
    expect(symbols.get('b c')!).toBeLessThan(160 - 14)
  })

  it('keeps symbols off the part that edges out of the same entity share', () => {
    const symbols = place({ 'a c': 'added', 'a d': 'removed' })
    expect(symbols.get('a c')!).toBeGreaterThan(60 + 10)
    expect(symbols.get('a d')!).toBeGreaterThan(60 + 14)
  })

  it('shares a part with edges of the same mark when others cover all of it', () => {
    // `a d` covers the first half of `a c`, and `b c` the second.
    expect(place({ 'a c': 'added', 'a d': 'added', 'b c': 'removed' }).get('a c')).toBeLessThan(60)
    expect(place({ 'a c': 'added', 'a d': 'removed', 'b c': 'added' }).get('a c')).toBeGreaterThan(
      60,
    )
  })
})
