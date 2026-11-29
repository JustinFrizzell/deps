import { describe, expect, it } from 'vitest'
import { trace, type Graph } from './index'

function graphOf(edges: [string, string][]): Graph {
  const names = [...new Set(edges.flat())]
  return {
    entities: names.map((name) => ({ name })),
    dependencies: edges.map(([upstream, downstream]) => ({ upstream, downstream })),
  }
}

const graph = graphOf([
  ['raw.a', 'stg.a'],
  ['raw.b', 'stg.b'],
  ['lookup', 'stg.b'],
  ['stg.a', 'mart.x'],
  ['stg.b', 'mart.x'],
  ['raw.b', 'mart.x'],
  ['mart.x', 'report'],
  ['other', 'unrelated'],
])

const sorted = (names: Iterable<string>) => [...names].sort()
const edges = (result: ReturnType<typeof trace>) =>
  result.dependencies.map((d) => `${d.upstream}->${d.downstream}`).sort()

describe('trace', () => {
  it('upstream follows dependencies all the way back, including the entity itself', () => {
    const result = trace(graph, 'stg.b', 'upstream')

    expect(sorted(result.entities)).toEqual(['lookup', 'raw.b', 'stg.b'])
    expect(edges(result)).toEqual(['lookup->stg.b', 'raw.b->stg.b'])
  })

  it('downstream follows dependents all the way forward', () => {
    const result = trace(graph, 'raw.b', 'downstream')

    expect(sorted(result.entities)).toEqual(['mart.x', 'raw.b', 'report', 'stg.b'])
    expect(edges(result)).toEqual([
      'mart.x->report',
      'raw.b->mart.x',
      'raw.b->stg.b',
      'stg.b->mart.x',
    ])
  })

  it('both-directions is upstream and downstream together, without edges that bypass the entity', () => {
    const result = trace(graph, 'stg.b', 'both-directions')

    expect(sorted(result.entities)).toEqual(['lookup', 'mart.x', 'raw.b', 'report', 'stg.b'])
    // raw.b -> mart.x joins an upstream entity to a downstream one without passing through stg.b.
    expect(edges(result)).toEqual([
      'lookup->stg.b',
      'mart.x->report',
      'raw.b->stg.b',
      'stg.b->mart.x',
    ])
  })

  it('all-connected follows dependencies in either direction across the whole connected island', () => {
    const result = trace(graph, 'stg.b', 'all-connected')

    expect(sorted(result.entities)).toEqual([
      'lookup',
      'mart.x',
      'raw.a',
      'raw.b',
      'report',
      'stg.a',
      'stg.b',
    ])
    expect(edges(result)).toEqual([
      'lookup->stg.b',
      'mart.x->report',
      'raw.a->stg.a',
      'raw.b->mart.x',
      'raw.b->stg.b',
      'stg.a->mart.x',
      'stg.b->mart.x',
    ])
  })

  it('an isolated entity traces to itself alone in all-connected mode', () => {
    const isolatedGraph: Graph = {
      entities: [...graph.entities, { name: 'solo' }],
      dependencies: graph.dependencies,
    }
    const result = trace(isolatedGraph, 'solo', 'all-connected')

    expect(sorted(result.entities)).toEqual(['solo'])
    expect(result.dependencies).toEqual([])
  })

  it('an entity with no dependencies traces to itself alone', () => {
    const result = trace(graph, 'raw.a', 'upstream')

    expect(sorted(result.entities)).toEqual(['raw.a'])
    expect(result.dependencies).toEqual([])
  })

  it('an entity missing from the graph traces to nothing', () => {
    const result = trace(graph, 'gone', 'both-directions')

    expect(sorted(result.entities)).toEqual([])
    expect(result.dependencies).toEqual([])
  })
})
