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

  it('loads the default document cleanly with its demo entities and settings', () => {
    const { graph, diagnostics } = loadDocument(DEFAULT_DOCUMENT_TEXT)

    expect(diagnostics).toEqual([])
    expect(graph.entities.map((e) => e.name).sort()).toEqual([
      'customise.colour_rules',
      'customise.delete_me',
      'customise.edit_data',
      'customise.edit_entities',
      'customise.start_over',
      'explore.detail_card',
      'explore.focus',
      'explore.search',
      'explore.trace_modes',
      'input.your_data.json',
      'share.download_html_viewer',
      'share.download_json',
      'share.export_png',
      'share.offline_viewer',
      'share.open_file',
      'start.start_here',
    ])
    expect(graph.dependencies).toContainEqual({
      upstream: 'input.your_data.json',
      downstream: 'start.start_here',
    })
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

/** The range of the only occurrence of `snippet` in `text`. */
function rangeOf(text: string, snippet: string) {
  const offset = text.indexOf(snippet)
  if (offset === -1 || text.indexOf(snippet, offset + 1) !== -1)
    throw new Error(`ambiguous ${snippet}`)
  return { offset, length: snippet.length }
}

function errorsIn(text: string) {
  return loadDocument(text).diagnostics
}

describe('loadDocument document rules', () => {
  it('requires the root to be an object, underlining the whole value', () => {
    const result = loadDocument('[1, 2]')

    expect(result.document).toBeNull()
    expect(result.graph).toEqual({ entities: [], dependencies: [] })
    expect(result.diagnostics).toEqual([
      {
        severity: 'error',
        message: 'The document must be a JSON object',
        range: { offset: 0, length: 6 },
      },
    ])
  })

  it('requires an entities property, pointing at the opening brace of the root', () => {
    expect(errorsIn(' {"entitys": []}')).toEqual([
      {
        severity: 'error',
        message: 'The document needs an "entities" array',
        range: { offset: 1, length: 1 },
      },
    ])
  })

  it('requires entities to be an array, underlining its value', () => {
    const text = '{"entities": {"name": "a"}}'
    expect(errorsIn(text)).toEqual([
      {
        severity: 'error',
        message: '"entities" must be an array',
        range: rangeOf(text, '{"name": "a"}'),
      },
    ])
  })

  it('requires each entity to be an object, underlining it', () => {
    const text = '{"entities": [{"name": "a", "dependencies": []}, "b"]}'
    expect(errorsIn(text)).toEqual([
      { severity: 'error', message: 'An entity must be an object', range: rangeOf(text, '"b"') },
    ])
  })

  it('requires an entity name, pointing at the opening brace of the entity', () => {
    const text = '{"entities": [{"dependencies": []}]}'
    expect(errorsIn(text)).toEqual([
      {
        severity: 'error',
        message: 'An entity needs a "name"',
        range: { offset: text.indexOf('{"d'), length: 1 },
      },
    ])
  })

  it.each([
    ['not a string', '42', 'An entity name must be a string'],
    ['empty', '""', 'An entity name must not be empty'],
    ['padded at the start', '" a"', 'The entity name " a" has leading or trailing whitespace'],
    ['padded at the end', '"a\\t"', 'The entity name "a\\t" has leading or trailing whitespace'],
  ])('rejects a name that is %s, underlining the name', (_, name, message) => {
    const text = `{"entities": [{"name": ${name}, "dependencies": []}]}`
    expect(errorsIn(text)).toEqual([{ severity: 'error', message, range: rangeOf(text, name) }])
  })

  it('rejects a whitespace-only name as padded', () => {
    expect(errorsIn('{"entities": [{"name": "  ", "dependencies": []}]}')).toEqual([
      expect.objectContaining({ message: expect.stringContaining('whitespace') }),
    ])
  })

  it('rejects every repeat of a name, case-sensitively, underlining the repeats', () => {
    const text = JSON.stringify({
      entities: [
        { name: 'a', dependencies: [] },
        { name: 'A', dependencies: [] },
        { name: 'a', dependencies: ['x'] },
        { name: 'a', dependencies: ['y'] },
      ],
    })
    const repeats = [...text.matchAll(/"name":"a"/g)].slice(1).map((m) => m.index + 7)

    expect(errorsIn(text)).toEqual(
      repeats.map((offset) => ({
        severity: 'error',
        message: 'Duplicate entity name "a"',
        range: { offset, length: 3 },
      })),
    )
  })

  it('requires a dependencies array, pointing at the opening brace of the entity', () => {
    const text = '{"entities": [{"name": "a"}]}'
    expect(errorsIn(text)).toEqual([
      {
        severity: 'error',
        message: 'The entity "a" needs a "dependencies" array',
        range: { offset: text.indexOf('{"name'), length: 1 },
      },
    ])
  })

  it('requires dependencies to be an array, underlining its value', () => {
    const text = '{"entities": [{"name": "a", "dependencies": "b"}]}'
    expect(errorsIn(text)).toEqual([
      {
        severity: 'error',
        message: '"dependencies" must be an array',
        range: rangeOf(text, '"b"'),
      },
    ])
  })

  it('requires every dependency to be a string, underlining each other value', () => {
    const text = '{"entities": [{"name": "a", "dependencies": ["b", 7, null]}]}'
    expect(errorsIn(text)).toEqual([
      { severity: 'error', message: 'A dependency must be a string', range: rangeOf(text, '7') },
      { severity: 'error', message: 'A dependency must be a string', range: rangeOf(text, 'null') },
    ])
  })

  it('requires a description, when present, to be a string, underlining its value', () => {
    const text = '{"entities": [{"name": "a", "dependencies": [], "description": ["x"]}]}'
    expect(errorsIn(text)).toEqual([
      {
        severity: 'error',
        message: '"description" must be a string',
        range: rangeOf(text, '["x"]'),
      },
    ])
  })

  it('reports every problem in the document, in text order', () => {
    const text = '{"entities": [{"name": ""}, 3, {"name": "b", "dependencies": [1]}]}'
    expect(errorsIn(text).map((d) => d.range.offset)).toEqual([
      text.indexOf('{"name": ""'),
      rangeOf(text, '""').offset,
      rangeOf(text, '3').offset,
      rangeOf(text, '1').offset,
    ])
  })

  it('allows and keeps extra properties on the root and on entities', () => {
    const doc = {
      title: 'Mine',
      entities: [{ name: 'a', dependencies: [], owner: { team: 'data' }, tags: ['x'] }],
    }

    const result = loadDocument(JSON.stringify(doc))

    expect(result.diagnostics).toEqual([])
    expect(result.document).toEqual(doc)
  })
})

describe('loadDocument diagnostic cap', () => {
  it('lists the first 100 diagnostics in text order and counts the rest', () => {
    const entities = Array.from({ length: 130 }, (_, i) => ({ name: `e${i}`, dependencies: [i] }))
    const text = JSON.stringify({ entities })

    const result = loadDocument(text)

    expect(result.diagnostics).toHaveLength(100)
    expect(result.diagnostics[99]!.range).toEqual({
      offset: rangeOf(text, '"dependencies":[99]').offset + '"dependencies":['.length,
      length: 2,
    })
    expect(result.omittedDiagnostics).toBe(30)
  })

  it('counts nothing omitted when under the cap', () => {
    expect(loadDocument(DEFAULT_DOCUMENT_TEXT).omittedDiagnostics).toBe(0)
  })
})

describe('loadDocument settings', () => {
  it('returns the effective Settings', () => {
    const text = JSON.stringify({ entities: [], settings: { fileExtensions: ['.dat'] } })

    expect(loadDocument(text).settings).toMatchObject({
      fileExtensions: ['.dat'],
      colourRules: expect.any(Array),
    })
  })

  it('reports a bad settings value as a Warning on that value, and applies the default', () => {
    const text = '{ "entities": [], "settings": { "fileExtensions": ".dat" } }'

    const result = loadDocument(text)

    expect(result.settings.fileExtensions).toContain('.csv')
    expect(result.diagnostics).toEqual([
      {
        severity: 'warning',
        message: expect.stringContaining('fileExtensions'),
        range: { offset: text.indexOf('".dat"'), length: '".dat"'.length },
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

describe('loadDocument Undocumented entities', () => {
  it('adds an Undocumented entity for each dependency name with no matching entity, once', () => {
    const text = JSON.stringify({
      entities: [
        { name: 'mart.orders', dependencies: ['raw.orders', 'raw.customers'] },
        { name: 'mart.customers', dependencies: ['raw.customers'] },
      ],
    })

    const { graph, diagnostics } = loadDocument(text)

    expect(diagnostics).toEqual([])
    expect(graph.entities).toEqual([
      { name: 'mart.orders' },
      { name: 'mart.customers' },
      { name: 'raw.orders', undocumented: true },
      { name: 'raw.customers', undocumented: true },
    ])
    expect(graph.dependencies).toContainEqual({
      upstream: 'raw.customers',
      downstream: 'mart.customers',
    })
  })
})

describe('loadDocument case-mismatch Warnings', () => {
  it('warns, without blocking, when a dependency matches a documented name apart from letter case', () => {
    const text = [
      '{ "entities": [',
      '  { "name": "raw.orders", "dependencies": [] },',
      '  { "name": "mart.orders", "dependencies": ["Raw.Orders"] }',
      '] }',
    ].join('\n')

    const result = loadDocument(text)

    expect(result.document).not.toBeNull()
    expect(result.diagnostics).toEqual([
      {
        severity: 'warning',
        message: '"Raw.Orders" is not a documented entity. Did you mean "raw.orders"?',
        range: { offset: text.indexOf('"Raw.Orders"'), length: '"Raw.Orders"'.length },
      },
    ])
    expect(result.graph.entities).toContainEqual({ name: 'Raw.Orders', undocumented: true })
  })

  it('does not warn when the dependency matches exactly', () => {
    const text = JSON.stringify({
      entities: [
        { name: 'a', dependencies: [] },
        { name: 'A', dependencies: ['a'] },
      ],
    })

    expect(loadDocument(text).diagnostics).toEqual([])
  })
})

describe('loadDocument repeated dependencies', () => {
  it('warns on each repeat of a dependency in one entity and draws the dependency once', () => {
    const text = [
      '{ "entities": [',
      '  { "name": "raw.orders", "dependencies": [] },',
      '  { "name": "mart.orders", "dependencies": ["raw.orders", "raw.orders"] }',
      '] }',
    ].join('\n')

    const result = loadDocument(text)

    const repeat = text.lastIndexOf('"raw.orders"')
    expect(result.document).not.toBeNull()
    expect(result.diagnostics).toEqual([
      {
        severity: 'warning',
        message: '"mart.orders" already depends on "raw.orders"',
        range: { offset: repeat, length: '"raw.orders"'.length },
      },
    ])
    expect(result.graph.dependencies).toEqual([
      { upstream: 'raw.orders', downstream: 'mart.orders' },
    ])
  })

  it('does not report a repeated undocumented dependency as a cycle or a second entity', () => {
    const text = JSON.stringify({ entities: [{ name: 'a', dependencies: ['x', 'x'] }] })

    const result = loadDocument(text)

    expect(result.diagnostics.map((d) => d.severity)).toEqual(['warning'])
    expect(result.graph.entities).toEqual([{ name: 'a' }, { name: 'x', undocumented: true }])
    expect(result.graph.dependencies).toEqual([{ upstream: 'x', downstream: 'a' }])
  })
})

describe('loadDocument cycles', () => {
  it('reports a cycle as a Validation error with an example path, blocking the Document', () => {
    const text = [
      '{ "entities": [',
      '  { "name": "a", "dependencies": ["c"] },',
      '  { "name": "b", "dependencies": ["a"] },',
      '  { "name": "c", "dependencies": ["b"] },',
      '  { "name": "d", "dependencies": ["c"] }',
      '] }',
    ].join('\n')

    const result = loadDocument(text)

    expect(result.document).toBeNull()
    expect(result.graph).toEqual({ entities: [], dependencies: [] })
    expect(result.diagnostics).toEqual([
      {
        severity: 'error',
        message: 'Dependencies form a cycle: a → b → c → a',
        range: { offset: text.indexOf('"c"'), length: 3 },
      },
    ])
  })

  it('reports a self-dependency as a cycle', () => {
    const text = '{ "entities": [{ "name": "a", "dependencies": ["a"] }] }'

    expect(loadDocument(text).diagnostics).toEqual([
      {
        severity: 'error',
        message: 'Dependencies form a cycle: a → a',
        range: { offset: text.lastIndexOf('"a"'), length: 3 },
      },
    ])
  })

  it('reports each separate cycle', () => {
    const text = JSON.stringify({
      entities: [
        { name: 'a', dependencies: ['b'] },
        { name: 'b', dependencies: ['a'] },
        { name: 'x', dependencies: ['x'] },
        { name: 'y', dependencies: ['a', 'undocumented'] },
      ],
    })

    expect(loadDocument(text).diagnostics.map((d) => d.message)).toEqual([
      'Dependencies form a cycle: a → b → a',
      'Dependencies form a cycle: x → x',
    ])
  })

  it('finds a cycle in a long chain without overflowing the stack', () => {
    const n = 20000
    const entities = Array.from({ length: n }, (_, i) => ({
      name: `e${i}`,
      dependencies: [`e${(i + 1) % n}`],
    }))

    const [diagnostic] = loadDocument(JSON.stringify({ entities })).diagnostics

    expect(diagnostic?.message).toMatch(/^Dependencies form a cycle: e0 → e19999 → e19998 → /)
  })
})
