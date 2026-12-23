import { describe, expect, it } from 'vitest'
import { highlightFor, listEntitiesByDisplayName, matchEntities, type Graph } from './index'

const graph: Graph = {
  entities: [
    { name: 'raw.Orders' },
    { name: 'stg.customers' },
    { name: 'mart.orders_daily' },
    { name: 'files.budget_2026.xlsx' },
    // Undocumented entities come after the documented ones.
    { name: 'legacy.ORDERS_archive' },
  ],
  dependencies: [],
}

describe('matchEntities', () => {
  it('matches text anywhere in the full name, ignoring case, in graph order', () => {
    expect(matchEntities(graph, 'orders')).toEqual([
      'raw.Orders',
      'mart.orders_daily',
      'legacy.ORDERS_archive',
    ])
  })

  it('matches across the namespace separator and file extensions', () => {
    expect(matchEntities(graph, 'stg.cus')).toEqual(['stg.customers'])
    expect(matchEntities(graph, '2026.XLSX')).toEqual(['files.budget_2026.xlsx'])
  })

  it('ignores whitespace around the query', () => {
    expect(matchEntities(graph, '  customers ')).toEqual(['stg.customers'])
  })

  it('finds a Likely renamed entity by either name', () => {
    const renamed: Graph = {
      entities: [{ name: 'stg.new', renamedFrom: 'raw.old' }, { name: 'stg.other' }],
      dependencies: [],
    }
    expect(matchEntities(renamed, 'RAW.old')).toEqual(['stg.new'])
    expect(matchEntities(renamed, 'stg.new')).toEqual(['stg.new'])
    expect(matchEntities(renamed, 'stg')).toEqual(['stg.new', 'stg.other'])
    expect([
      ...highlightFor(renamed, { selectedId: null, traceMode: null, searchQuery: 'old' }).matched,
    ]).toEqual(['stg.new'])
  })

  it('a blank query matches nothing', () => {
    expect(matchEntities(graph, '')).toEqual([])
    expect(matchEntities(graph, '   ')).toEqual([])
  })

  it('a query nothing contains matches nothing', () => {
    expect(matchEntities(graph, 'invoices')).toEqual([])
  })
})

describe('listEntitiesByDisplayName', () => {
  it('sorts all entities alphabetically by Display name, ignoring case, with full name as tiebreaker', () => {
    const withTies: Graph = {
      entities: [
        { name: 'stg.orders' },
        { name: 'raw.Orders' },
        { name: 'files.budget_2026.xlsx' },
        { name: 'mart.alpha' },
      ],
      dependencies: [],
    }

    expect(listEntitiesByDisplayName(withTies)).toEqual([
      'mart.alpha',
      'files.budget_2026.xlsx',
      'raw.Orders',
      'stg.orders',
    ])
  })
})

describe('with a collapsed group of Affected entities', () => {
  const group = { id: ' Affected by ["b.changed"]', causes: ['b.changed'], members: ['z.x', 'a.y'] }
  const graph = {
    entities: [{ name: 'b.changed' }, { name: group.id, group }],
    dependencies: [{ upstream: 'b.changed', downstream: group.id }],
  }

  it('finds the entities inside it, and never the group itself', () => {
    expect(matchEntities(graph, 'A')).toEqual(['b.changed', 'a.y'])
    expect(listEntitiesByDisplayName(graph)).toEqual(['b.changed', 'z.x', 'a.y'])
  })

  it('highlights the group as a match', () => {
    const { matched } = highlightFor(graph, { selectedId: null, traceMode: null, searchQuery: 'y' })
    expect(matched).toEqual(new Set([group.id]))
  })
})
