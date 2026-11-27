import { describe, expect, it } from 'vitest'
import { DEFAULT_DOCUMENT_TEXT, loadDocument } from './index'

describe('loadDocument', () => {
  it('returns the graph of a valid Document', () => {
    const text = JSON.stringify({
      entities: [
        { name: 'raw.orders', dependencies: [] },
        { name: 'staging.orders', dependencies: ['raw.orders'] },
        { name: 'mart.orders', dependencies: ['staging.orders', 'raw.orders'] },
      ],
    })

    const result = loadDocument(text)

    expect(result.diagnostics).toEqual([])
    expect(result.graph.entities.map((e) => e.name)).toEqual([
      'raw.orders',
      'staging.orders',
      'mart.orders',
    ])
    expect(result.graph.dependencies).toEqual([
      { upstream: 'raw.orders', downstream: 'staging.orders' },
      { upstream: 'staging.orders', downstream: 'mart.orders' },
      { upstream: 'raw.orders', downstream: 'mart.orders' },
    ])
  })

  it('returns the parsed Document, keeping extra properties', () => {
    const doc = {
      entities: [{ name: 'a', dependencies: [], description: 'A', owner: 'team' }],
      settings: { nodeSize: 'large' },
      title: 'Mine',
    }

    expect(loadDocument(JSON.stringify(doc)).document).toEqual(doc)
  })

  it('carries each entity description into the graph', () => {
    const text = JSON.stringify({
      entities: [{ name: 'a', dependencies: [], description: 'The A table' }],
    })

    expect(loadDocument(text).graph.entities[0]?.description).toBe('The A table')
  })

  it('loads the default document as raw.orders feeding mart.orders', () => {
    const { graph, diagnostics } = loadDocument(DEFAULT_DOCUMENT_TEXT)

    expect(diagnostics).toEqual([])
    expect(graph.entities.map((e) => e.name).sort()).toEqual(['mart.orders', 'raw.orders'])
    expect(graph.dependencies).toEqual([{ upstream: 'raw.orders', downstream: 'mart.orders' }])
  })
})

describe('loadDocument with invalid JSON syntax', () => {
  it('reports the syntax error at its position, with no Document and an empty graph', () => {
    const text = '{ "entities": [ }'

    const result = loadDocument(text)

    expect(result.document).toBeNull()
    expect(result.graph).toEqual({ entities: [], dependencies: [] })
    expect(result.diagnostics[0]).toEqual({
      severity: 'error',
      message: expect.stringContaining('Expected a value'),
      range: { offset: 16, length: 1 },
    })
  })

  it('reports every syntax error, once per position', () => {
    const result = loadDocument('{ "entities": [], "a": 1 "b": 2, }')

    expect(result.diagnostics.map((d) => d.range.offset)).toEqual([25, 33])
    expect(result.diagnostics.every((d) => d.severity === 'error')).toBe(true)
  })

  it('treats comments and trailing commas as errors, because a Document is strict JSON', () => {
    expect(loadDocument('{ "entities": [] // note\n}').diagnostics).toHaveLength(1)
    expect(loadDocument('{ "entities": [], }').diagnostics).toHaveLength(1)
  })

  it('reports empty text as an error', () => {
    expect(loadDocument('').diagnostics).toEqual([expect.objectContaining({ severity: 'error' })])
  })
})

describe('loadDocument settings', () => {
  it('returns the effective Settings', () => {
    const text = JSON.stringify({ entities: [], settings: { nodeSize: 'small' } })

    expect(loadDocument(text).settings).toMatchObject({
      nodeSize: 'small',
      colourRules: expect.any(Array),
    })
  })

  it('reports a bad settings value as a Warning on that value, and applies the default', () => {
    const text = '{ "entities": [], "settings": { "nodeSize": "huge" } }'

    const result = loadDocument(text)

    expect(result.settings.nodeSize).toBe('medium')
    expect(result.diagnostics).toEqual([
      {
        severity: 'warning',
        message: expect.stringContaining('nodeSize'),
        range: { offset: text.indexOf('"huge"'), length: '"huge"'.length },
      },
    ])
  })

  it('reports a settings value that is not an object as a Warning on it', () => {
    const text = '{ "entities": [], "settings": 3 }'

    expect(loadDocument(text).diagnostics).toEqual([
      expect.objectContaining({
        severity: 'warning',
        range: { offset: text.indexOf('3'), length: 1 },
      }),
    ])
  })
})
