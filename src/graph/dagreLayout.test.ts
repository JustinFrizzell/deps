import { describe, expect, it } from 'vitest'
import { largeEntities } from '../../e2e/support/largeDocument'
import { dagreLayout, rankerFor } from './dagreLayout'

describe('dagreLayout', () => {
  it('places each entity to the right of the entities it depends on', () => {
    const positions = dagreLayout({
      nodes: [
        { id: 'mart.orders', width: 120, height: 40 },
        { id: 'raw.orders', width: 120, height: 40 },
        { id: 'staging.orders', width: 120, height: 40 },
      ],
      edges: [
        { source: 'raw.orders', target: 'staging.orders' },
        { source: 'staging.orders', target: 'mart.orders' },
      ],
    })

    expect(positions['raw.orders']!.x).toBeLessThan(positions['staging.orders']!.x)
    expect(positions['staging.orders']!.x).toBeLessThan(positions['mart.orders']!.x)
  })

  it('leaves room between ranks for each entity width', () => {
    const positions = dagreLayout({
      nodes: [
        { id: 'a', width: 300, height: 40 },
        { id: 'b', width: 300, height: 40 },
      ],
      edges: [{ source: 'a', target: 'b' }],
    })

    expect(positions.b!.x - positions.a!.x).toBeGreaterThanOrEqual(300)
  })

  it('lays out 2,000 entities within a few seconds', () => {
    const entities = largeEntities(2000)
    const names = new Set(entities.flatMap((e) => [e.name, ...e.dependencies]))
    const started = performance.now()

    const positions = dagreLayout({
      nodes: [...names].map((id) => ({ id, width: 180, height: 44 })),
      edges: entities.flatMap((e) => e.dependencies.map((source) => ({ source, target: e.name }))),
    })

    expect(Object.keys(positions)).toHaveLength(names.size)
    expect(performance.now() - started).toBeLessThan(6000)
  }, 60_000)

  it('keeps the network-simplex ranker up to 500 entities and uses tight-tree above', () => {
    expect(rankerFor(500)).toBe('network-simplex')
    expect(rankerFor(501)).toBe('tight-tree')
  })
})
