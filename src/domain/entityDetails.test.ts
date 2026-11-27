import { describe, expect, it } from 'vitest'
import { DEFAULT_FILE_EXTENSIONS, entityDetails, loadDocument } from './index'

function load(document: unknown) {
  const result = loadDocument(JSON.stringify(document))
  return (name: string) =>
    entityDetails(result.document, result.graph, name, DEFAULT_FILE_EXTENSIONS)
}

const details = load({
  entities: [
    { name: 'raw.a', dependencies: [] },
    { name: 'raw.b', dependencies: [] },
    {
      name: 'stg.orders',
      description: 'Cleaned orders',
      dependencies: ['raw.a', 'raw.b'],
      owner: { team: 'data', contact: { email: 'd@example.com' } },
      tags: ['core', 'daily'],
      rows: 12,
      archived: false,
      notes: null,
      empty: {},
    },
    { name: 'mart.x', dependencies: ['stg.orders'] },
    { name: 'mart.report.xlsx', dependencies: ['mart.x'] },
  ],
})

describe('entityDetails', () => {
  it('names the entity by Namespace, Display name and full name', () => {
    expect(details('mart.report.xlsx')).toMatchObject({
      name: 'mart.report.xlsx',
      namespace: 'mart',
      displayName: 'report.xlsx',
    })
  })

  it('lists direct dependencies and dependents, and counts Upstream and Downstream transitively', () => {
    expect(details('stg.orders')).toMatchObject({
      description: 'Cleaned orders',
      dependsOn: ['raw.a', 'raw.b'],
      usedBy: ['mart.x'],
      upstreamCount: 2,
      downstreamCount: 2,
    })
  })

  it('flattens extra properties into dotted keys with JSON values', () => {
    expect(details('stg.orders')!.properties).toEqual([
      ['owner.team', '"data"'],
      ['owner.contact.email', '"d@example.com"'],
      ['tags', '["core","daily"]'],
      ['rows', '12'],
      ['archived', 'false'],
      ['notes', 'null'],
      ['empty', '{}'],
    ])
    expect(details('raw.a')!.properties).toEqual([])
  })

  it('marks an entity named only in dependencies as undocumented', () => {
    const withGap = load({ entities: [{ name: 'stg.a', dependencies: ['src.missing'] }] })

    expect(withGap('src.missing')).toMatchObject({
      undocumented: true,
      usedBy: ['stg.a'],
      properties: [],
    })
    expect(withGap('stg.a')!.undocumented).toBe(false)
  })

  it('is null for a name the graph does not have', () => {
    expect(details('nope')).toBeNull()
  })
})
