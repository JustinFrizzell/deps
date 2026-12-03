import { describe, expect, it } from 'vitest'
import { DEFAULT_FILE_EXTENSIONS } from './displayName'
import {
  createEntityDraft,
  createNewEntityDraft,
  deleteEntityText,
  eligibleDependencies,
  patchEntityText,
  updateDraftDisplayName,
  updateDraftFullName,
  validateEntityDraft,
} from './entityEdits'
import { loadDocument } from './loadDocument'

const SAMPLE_TEXT = JSON.stringify(
  {
    entities: [
      { name: 'raw.orders.csv', description: 'Source file', dependencies: [], owner: 'data' },
      { name: 'stg.orders', description: 'Cleaned', dependencies: ['raw.orders.csv', 'raw.undoc'] },
      { name: 'mart.revenue', dependencies: ['stg.orders'] },
    ],
    settings: { colourRules: [] },
  },
  null,
  2,
)

function loaded(text = SAMPLE_TEXT) {
  const res = loadDocument(text)
  if (!res.document) throw new Error('Expected valid document')
  return { text, document: res.document, graph: res.graph }
}

describe('entityEdits', () => {
  it('syncs display name and full name while preserving namespace and file extensions', () => {
    const { document, graph } = loaded()
    let draft = createEntityDraft(document, graph, 'raw.orders.csv', DEFAULT_FILE_EXTENSIONS)
    expect(draft.displayNameInput).toBe('orders.csv')

    draft = updateDraftDisplayName(draft, 'sales.csv')
    expect(draft.fullName).toBe('raw.sales.csv')

    draft = updateDraftFullName(draft, 'bronze.sales.csv', DEFAULT_FILE_EXTENSIONS)
    expect(draft.displayNameInput).toBe('sales.csv')
  })

  it('does not repeat prefix in fullName when typing a dotted display name character by character', () => {
    const { document, graph } = loaded()
    let namespaced = createEntityDraft(document, graph, 'stg.orders', DEFAULT_FILE_EXTENSIONS)
    for (let i = 1; i <= 'home.xlsx'.length; i++) {
      namespaced = updateDraftDisplayName(namespaced, 'home.xlsx'.slice(0, i))
    }
    expect(namespaced.displayNameInput).toBe('home.xlsx')
    expect(namespaced.fullName).toBe('stg.home.xlsx')

    let plain = createNewEntityDraft()
    for (let i = 1; i <= 'home.xlsx'.length; i++) {
      plain = updateDraftDisplayName(plain, 'home.xlsx'.slice(0, i))
    }
    expect(plain.displayNameInput).toBe('home.xlsx')
    expect(plain.fullName).toBe('home.xlsx')

    // Updating fullName updates the namespace preserved by subsequent display-name edits.
    let rebased = updateDraftFullName(plain, 'bronze.home.xlsx', DEFAULT_FILE_EXTENSIONS)
    for (let i = 1; i <= 'report.csv'.length; i++) {
      rebased = updateDraftDisplayName(rebased, 'report.csv'.slice(0, i))
    }
    expect(rebased.fullName).toBe('bronze.report.csv')
  })

  it('validates empty, padded, and duplicate entity names', () => {
    const { document, graph } = loaded()
    const blank = createNewEntityDraft()
    expect(validateEntityDraft(blank, graph, DEFAULT_FILE_EXTENSIONS).valid).toBe(false)

    const padded = updateDraftFullName(blank, ' raw.x ', DEFAULT_FILE_EXTENSIONS)
    expect(validateEntityDraft(padded, graph, DEFAULT_FILE_EXTENSIONS).valid).toBe(false)

    const duplicate = updateDraftFullName(blank, 'stg.orders', DEFAULT_FILE_EXTENSIONS)
    expect(validateEntityDraft(duplicate, graph, DEFAULT_FILE_EXTENSIONS).valid).toBe(false)

    const existing = createEntityDraft(document, graph, 'stg.orders', DEFAULT_FILE_EXTENSIONS)
    expect(validateEntityDraft(existing, graph, DEFAULT_FILE_EXTENSIONS).valid).toBe(true)
  })

  it('excludes self, already-linked entities, and cycle-creating choices from eligibleDependencies', () => {
    const { document, graph } = loaded()
    const draft = createEntityDraft(document, graph, 'stg.orders', DEFAULT_FILE_EXTENSIONS)

    // mart.revenue is downstream of stg.orders, so adding it as upstream would create a cycle.
    expect(eligibleDependencies(graph, draft, 'dependsOn')).toEqual([])
    // raw.orders.csv and raw.undoc are upstream of stg.orders, so adding them as downstream would cycle.
    expect(eligibleDependencies(graph, draft, 'usedBy')).toEqual([])
  })

  it('patches rename with cascading dependency updates while preserving extra properties', () => {
    const { text, document, graph } = loaded()
    let draft = createEntityDraft(document, graph, 'raw.orders.csv', DEFAULT_FILE_EXTENSIONS)
    draft = updateDraftDisplayName(draft, 'invoices.csv')
    draft = { ...draft, description: 'Updated source' }

    const nextText = patchEntityText(text, document, draft)
    const next = loadDocument(nextText)
    expect(next.diagnostics).toEqual([])
    const renamed = next.document!.entities.find((e) => e.name === 'raw.invoices.csv')
    expect(renamed).toMatchObject({
      name: 'raw.invoices.csv',
      description: 'Updated source',
      owner: 'data',
    })
    const stg = next.document!.entities.find((e) => e.name === 'stg.orders')
    expect(stg?.dependencies).toEqual(['raw.invoices.csv', 'raw.undoc'])
  })

  it('promotes an undocumented entity when saved and updates usedBy edges', () => {
    const { text, document, graph } = loaded()
    let draft = createEntityDraft(document, graph, 'raw.undoc', DEFAULT_FILE_EXTENSIONS)
    expect(draft.wasUndocumented).toBe(true)
    draft = { ...draft, description: 'Now documented', usedBy: ['stg.orders', 'mart.revenue'] }

    const nextText = patchEntityText(text, document, draft)
    const next = loadDocument(nextText)
    expect(next.diagnostics).toEqual([])
    expect(next.document!.entities.find((e) => e.name === 'raw.undoc')).toEqual({
      name: 'raw.undoc',
      description: 'Now documented',
      dependencies: [],
    })
    expect(next.document!.entities.find((e) => e.name === 'mart.revenue')?.dependencies).toContain(
      'raw.undoc',
    )
  })

  it('deletes an entity and strips all incoming references from other entities', () => {
    const { text, document } = loaded()
    const nextText = deleteEntityText(text, document, 'stg.orders')
    const next = loadDocument(nextText)
    expect(next.diagnostics).toEqual([])
    expect(next.document!.entities.map((e) => e.name)).toEqual(['raw.orders.csv', 'mart.revenue'])
    expect(next.document!.entities.find((e) => e.name === 'mart.revenue')?.dependencies).toEqual([])
  })

  it('deletes an undocumented entity by stripping all references to it', () => {
    const { text, document } = loaded()
    const nextText = deleteEntityText(text, document, 'raw.undoc')
    const next = loadDocument(nextText)
    expect(next.graph.entities.some((e) => e.name === 'raw.undoc')).toBe(false)
    expect(next.document!.entities.find((e) => e.name === 'stg.orders')?.dependencies).toEqual([
      'raw.orders.csv',
    ])
  })
})
