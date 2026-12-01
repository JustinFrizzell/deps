import { describe, expect, it } from 'vitest'
import { subgraph } from './subgraph'
import type { Graph } from './types'

const GRAPH: Graph = {
  entities: [
    { name: 'raw.orders' },
    { name: 'staging.orders' },
    { name: 'mart.orders' },
    { name: 'raw.payments' },
  ],
  dependencies: [
    { upstream: 'raw.orders', downstream: 'staging.orders' },
    { upstream: 'staging.orders', downstream: 'mart.orders' },
    { upstream: 'raw.orders', downstream: 'mart.orders' },
    { upstream: 'raw.payments', downstream: 'mart.orders' },
  ],
}

describe('subgraph', () => {
  it('keeps only the chosen entities and dependencies whose endpoints are both included', () => {
    const result = subgraph(GRAPH, new Set(['raw.orders', 'staging.orders', 'mart.orders']))
    expect(result.entities.map((e) => e.name)).toEqual([
      'raw.orders',
      'staging.orders',
      'mart.orders',
    ])
    expect(result.dependencies).toEqual([
      { upstream: 'raw.orders', downstream: 'staging.orders' },
      { upstream: 'staging.orders', downstream: 'mart.orders' },
      { upstream: 'raw.orders', downstream: 'mart.orders' },
    ])
  })

  it('returns an empty graph when no entity ids match', () => {
    expect(subgraph(GRAPH, new Set(['missing']))).toEqual({ entities: [], dependencies: [] })
  })
})
