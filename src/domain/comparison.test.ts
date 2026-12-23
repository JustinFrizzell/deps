import { describe, expect, it } from 'vitest'
import { compare, condensedGraph, latestVersionOf, loadDocument, trace, type Graph } from './index'

type Entities = Record<string, string[]>

const text = (entities: Entities, extra: object = {}) =>
  JSON.stringify({
    ...extra,
    entities: Object.entries(entities).map(([name, dependencies]) => ({ name, dependencies })),
  })

const compareTexts = (before: string, after: string) =>
  compare(loadDocument(before), loadDocument(after))
const compareEntities = (before: Entities, after: Entities) =>
  compareTexts(text(before), text(after))

/** Each entity as "name", with its mark or "muted". */
const entities = (graph: Graph) =>
  Object.fromEntries(
    graph.entities.map((e) => [e.name, e.mark ?? (e.muted ? 'muted' : 'unmarked')]),
  )
const dependencies = (graph: Graph) =>
  Object.fromEntries(
    graph.dependencies.map((d) => [`${d.upstream}->${d.downstream}`, d.mark ?? 'unmarked']),
  )

describe('compare', () => {
  it('reports an added entity and its Dependencies as separate Changes of that entity', () => {
    const comparison = compareEntities({ a: [], b: [] }, { a: [], b: [], c: ['a', 'b'] })

    expect(comparison.changed).toEqual([
      {
        name: 'c',
        mark: 'added',
        changes: [
          { type: 'entity', mark: 'added' },
          { type: 'dependency', mark: 'added', upstream: 'a' },
          { type: 'dependency', mark: 'added', upstream: 'b' },
        ],
      },
    ])
    expect(comparison.changeCount).toBe(3)
  })

  it('reports a removed entity and its Dependencies', () => {
    const comparison = compareEntities({ a: [], c: ['a'] }, { a: [] })

    expect(comparison.changed).toEqual([
      {
        name: 'c',
        mark: 'removed',
        changes: [
          { type: 'entity', mark: 'removed' },
          { type: 'dependency', mark: 'removed', upstream: 'a' },
        ],
      },
    ])
    expect(comparison.changeCount).toBe(2)
  })

  it('gives a changed Dependency to its downstream end, which is altered', () => {
    const comparison = compareEntities({ a: [], b: [], c: ['a'] }, { a: [], b: [], c: ['b'] })

    expect(comparison.changed).toEqual([
      {
        name: 'c',
        mark: 'altered',
        changes: [
          { type: 'dependency', mark: 'added', upstream: 'b' },
          { type: 'dependency', mark: 'removed', upstream: 'a' },
        ],
      },
    ])
  })

  it('reports a reversed Dependency as one removed and one added', () => {
    const comparison = compareEntities({ a: [], b: ['a'] }, { a: ['b'], b: [] })

    expect(comparison.changed).toEqual([
      {
        name: 'a',
        mark: 'altered',
        changes: [{ type: 'dependency', mark: 'added', upstream: 'b' }],
      },
      {
        name: 'b',
        mark: 'altered',
        changes: [{ type: 'dependency', mark: 'removed', upstream: 'a' }],
      },
    ])
  })

  it('ignores formatting, ordering, repeated dependencies and Settings', () => {
    const before = text({ a: [], b: [], c: ['a', 'b'] })
    const after = JSON.stringify(
      {
        entities: [
          { dependencies: ['b', 'a', 'a'], name: 'c' },
          { dependencies: [], name: 'b' },
          { dependencies: [], name: 'a' },
        ],
        settings: { colourRules: [{ colour: 'teal', match: 'a', enabled: true }] },
      },
      null,
      4,
    )

    expect(compareTexts(before, after)).toMatchObject({ changed: [], changeCount: 0 })
  })

  it('counts an Undocumented entity as added or removed with the Dependencies that name it', () => {
    const comparison = compareEntities({ a: ['old'] }, { a: ['new'] })

    expect(comparison.changed.map((c) => [c.name, c.mark])).toEqual([
      ['a', 'altered'],
      ['new', 'added'],
      ['old', 'removed'],
    ])
    expect(comparison.changeCount).toBe(4)
  })

  it('does not remove an entity that is still named as a dependency', () => {
    const comparison = compareEntities({ a: [], b: ['a'] }, { b: ['a'] })

    expect(comparison.changed).toEqual([])
  })
})

describe('condensedGraph', () => {
  it('draws changed entities and both ends of changed Dependencies, and nothing else', () => {
    const comparison = compareEntities(
      { a: [], b: [], c: ['a'], gone: ['a'], far: ['c'] },
      { a: [], b: [], c: ['a', 'b'], far: ['c'], fresh: [] },
    )
    const graph = condensedGraph(comparison)

    expect(entities(graph)).toEqual({
      a: 'muted',
      b: 'muted',
      c: 'altered',
      fresh: 'added',
      gone: 'removed',
    })
    expect(dependencies(graph)).toEqual({
      'a->c': 'unmarked',
      'b->c': 'added',
      'a->gone': 'removed',
    })
  })

  it('can be traced through the cycle that a reversed Dependency makes', () => {
    const graph = condensedGraph(compareEntities({ a: [], b: ['a'] }, { a: ['b'], b: [] }))

    expect(dependencies(graph)).toEqual({ 'b->a': 'added', 'a->b': 'removed' })
    for (const mode of ['upstream', 'downstream', 'both-directions', 'all-connected'] as const) {
      expect(trace(graph, 'a', mode).entities).toEqual(new Set(['a', 'b']))
      expect(trace(graph, 'a', mode).dependencies).toHaveLength(2)
    }
  })

  it('is empty when there are no Changes', () => {
    const graph = condensedGraph(compareEntities({ a: [], b: ['a'] }, { a: [], b: ['a'] }))

    expect(graph).toEqual({ entities: [], dependencies: [] })
  })
})

describe('latestVersionOf', () => {
  it('is the "after" version, or the "before" version for an entity that was removed', () => {
    const comparison = compareEntities({ a: [], gone: ['a'] }, { a: [] })

    expect(latestVersionOf(comparison, 'a')).toBe(comparison.after)
    expect(latestVersionOf(comparison, 'gone')).toBe(comparison.before)
  })
})
