import { describe, expect, it } from 'vitest'
import { matchEntities, type Graph } from './index'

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

  it('a blank query matches nothing', () => {
    expect(matchEntities(graph, '')).toEqual([])
    expect(matchEntities(graph, '   ')).toEqual([])
  })

  it('a query nothing contains matches nothing', () => {
    expect(matchEntities(graph, 'invoices')).toEqual([])
  })
})
