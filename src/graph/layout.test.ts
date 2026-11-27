import { describe, expect, it } from 'vitest'
import { layout } from './layout'

describe('layout', () => {
  it('places each entity to the right of the entities it depends on', async () => {
    const positions = await layout({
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

  it('leaves room between ranks for each entity width', async () => {
    const positions = await layout({
      nodes: [
        { id: 'a', width: 300, height: 40 },
        { id: 'b', width: 300, height: 40 },
      ],
      edges: [{ source: 'a', target: 'b' }],
    })

    expect(positions.b!.x - positions.a!.x).toBeGreaterThanOrEqual(300)
  })
})
