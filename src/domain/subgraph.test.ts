import { describe, expect, it } from 'vitest'
import { drawsSame, subgraph } from './subgraph'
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

describe('drawsSame', () => {
  it('ignores descriptions', () => {
    const described: Graph = {
      ...GRAPH,
      entities: GRAPH.entities.map((e) => ({ ...e, description: 'New' })),
    }
    expect(drawsSame(GRAPH, described)).toBe(true)
  })

  it.each<[string, Graph]>([
    ['a renamed entity', { ...GRAPH, entities: [{ name: 'x' }, ...GRAPH.entities.slice(1)] }],
    ['a removed entity', { ...GRAPH, entities: GRAPH.entities.slice(1) }],
    ['a reordered entity', { ...GRAPH, entities: GRAPH.entities.toReversed() }],
    [
      'an Undocumented entity',
      {
        ...GRAPH,
        entities: [{ name: 'raw.orders', undocumented: true }, ...GRAPH.entities.slice(1)],
      },
    ],
    [
      'a marked entity',
      { ...GRAPH, entities: [{ name: 'raw.orders', mark: 'added' }, ...GRAPH.entities.slice(1)] },
    ],
    [
      'a muted entity',
      { ...GRAPH, entities: [{ name: 'raw.orders', muted: true }, ...GRAPH.entities.slice(1)] },
    ],
    [
      'a group with other members',
      {
        ...GRAPH,
        entities: [
          { name: 'raw.orders', group: { id: 'raw.orders', causes: [], members: ['a'] } },
          ...GRAPH.entities.slice(1),
        ],
      },
    ],
    [
      'a marked dependency',
      {
        ...GRAPH,
        dependencies: [
          { ...GRAPH.dependencies[0]!, mark: 'removed' },
          ...GRAPH.dependencies.slice(1),
        ],
      },
    ],
    ['a removed dependency', { ...GRAPH, dependencies: GRAPH.dependencies.slice(1) }],
    [
      'a changed dependency',
      {
        ...GRAPH,
        dependencies: [
          { upstream: 'raw.payments', downstream: 'staging.orders' },
          ...GRAPH.dependencies.slice(1),
        ],
      },
    ],
  ])('notices %s', (_, changed) => {
    expect(drawsSame(GRAPH, changed)).toBe(false)
  })
})
