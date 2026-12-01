import { describe, expect, it } from 'vitest'
import type { Graph } from '@/domain'
import { focusTarget } from './viewSlice'

const GRAPH: Graph = {
  entities: [
    { name: 'raw.orders' },
    { name: 'staging.orders' },
    { name: 'mart.orders' },
    { name: 'mart.billing' },
  ],
  dependencies: [
    { upstream: 'raw.orders', downstream: 'staging.orders' },
    { upstream: 'staging.orders', downstream: 'mart.orders' },
  ],
}

describe('focusTarget', () => {
  it('returns null when nothing is highlighted or only an entity is selected', () => {
    expect(focusTarget(GRAPH, null, null, null, '')).toBeNull()
    expect(focusTarget(GRAPH, null, 'mart.orders', null, '')).toBeNull()
  })

  it('returns traced entities when a trace mode is active', () => {
    expect(focusTarget(GRAPH, null, 'mart.orders', 'upstream', '')?.sort()).toEqual([
      'mart.orders',
      'raw.orders',
      'staging.orders',
    ])
  })

  it('returns matched entities when a search query is active', () => {
    expect(focusTarget(GRAPH, null, null, null, 'billing')).toEqual(['mart.billing'])
    expect(focusTarget(GRAPH, null, null, null, 'no-such-entity')).toBeNull()
  })

  it('returns null when already focused on the exact same highlighted set, and allows narrowing', () => {
    const focused = ['raw.orders', 'staging.orders', 'mart.orders']
    expect(focusTarget(GRAPH, focused, 'mart.orders', 'upstream', '')).toBeNull()
    expect(focusTarget(GRAPH, focused, 'staging.orders', 'upstream', '')?.sort()).toEqual([
      'raw.orders',
      'staging.orders',
    ])
  })
})
