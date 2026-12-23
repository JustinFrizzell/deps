// PROTOTYPE: sample Comparisons built from the enterprise example.
import exampleText from '../../../examples/enterprise-500.json?raw'
import { hasErrors, loadDocument, type Document, type Entity } from '@/domain'
import { compare, type Comparison } from './compare'
import { SMALL_GRAPH } from './smallGraph'

/** Colour rules on, so the marks can be judged beside the Palette colour stripes. */
const beforeText = JSON.stringify({
  ...(JSON.parse(exampleText) as Document),
  settings: {
    colourRules: ['bronze', 'silver', 'gold'].map((colour) => ({
      colour,
      match: `${colour}.`,
      enabled: true,
    })),
  },
})

export type DataSet = 'tiny' | 'small' | 'large'

type Edit = (tools: ReturnType<typeof toolsFor>) => void

function toolsFor(document: Document) {
  const get = (name: string): Entity => {
    const entity = document.entities.find((e) => e.name === name)
    if (!entity) throw new Error(`Sample data: no entity ${name}`)
    return entity
  }
  const drop = (name: string) => {
    get(name)
    document.entities = document.entities.filter((e) => e.name !== name)
  }
  return {
    document,
    get,
    add: (entity: Entity) => document.entities.push(entity),
    /** Removes only the entry, so an entity still depended on becomes undocumented. */
    undocument: drop,
    /** Removes the entity and every dependency on it. */
    remove: (name: string) => {
      drop(name)
      for (const e of document.entities) e.dependencies = e.dependencies.filter((d) => d !== name)
    },
    rename: (from: string, to: string) => {
      get(from).name = to
      for (const e of document.entities) {
        e.dependencies = e.dependencies.map((d) => (d === from ? to : d))
      }
    },
    link: (upstream: string, downstream: string) => get(downstream).dependencies.push(upstream),
    unlink: (upstream: string, downstream: string) => {
      const entity = get(downstream)
      if (!entity.dependencies.includes(upstream)) {
        throw new Error(`Sample data: ${downstream} doesn't depend on ${upstream}`)
      }
      entity.dependencies = entity.dependencies.filter((d) => d !== upstream)
    },
  }
}

const EDITS: Record<Exclude<DataSet, 'tiny'>, Edit> = {
  small: ({ add, get, unlink }) => {
    unlink('gold.shared.dim_campaign', 'gold.sales.fct_lead_conversion')
    get('silver.supply_chain.pick_task').description =
      'One row per pick task, including tasks cancelled before picking started.'
    get('bronze.greenhouse.candidate').schedule = '0 6 * * *'
    add({
      name: 'silver.hr.candidate_source',
      description: 'Where each candidate came from: referral, agency, job board or direct.',
      dependencies: ['bronze.greenhouse.candidate'],
      owner: { team: 'people-data', channel: '#data-people' },
      platform: 'lakehouse',
      schedule: '0 7 * * *',
    })
  },
  large: ({ document, add, get, link, unlink, remove, rename, undocument }) => {
    rename('silver.marketing.email_send', 'silver.marketing.email_delivery')
    rename('silver.customer.satisfaction', 'silver.customer.satisfaction_score')

    // A reversed Dependency: neither version has a cycle, but both drawn together do.
    unlink('silver.marketing.web_session', 'silver.marketing.conversion')
    link('silver.marketing.conversion', 'silver.marketing.web_session')

    // Undocumented to documented, and the reverse.
    for (const name of ['source.hubspot.contact', 'source.zendesk.agents']) {
      add({ name, description: 'Now documented in the catalogue.', dependencies: [] })
    }
    undocument('source.app_telemetry.sessions')

    const legacyReports = document.entities.filter((e) => e.name.startsWith('dw_legacy.reports.'))
    for (const { name } of legacyReports) remove(name)

    add({
      name: 'source.consent_hub.preferences',
      description: 'Marketing consent choices. System of record.',
      dependencies: [],
      platform: 'external',
    })
    add({
      name: 'bronze.consent_hub.preferences',
      description: 'Raw landing copy of consent choices.',
      dependencies: ['source.consent_hub.preferences'],
      platform: 'lakehouse',
    })
    add({
      name: 'silver.customer.consent',
      description: 'Current consent for each customer and channel.',
      dependencies: ['bronze.consent_hub.preferences', 'silver.customer.identity_graph'],
      platform: 'lakehouse',
    })
    link('silver.customer.consent', 'silver.marketing.email_delivery')
    link('silver.customer.consent', 'export.hubspot.audience_segments')

    for (const entity of document.entities) {
      if (entity.name.startsWith('silver.marketing.')) {
        entity.owner = { team: 'growth-data', channel: '#data-growth' }
      }
      if (entity.name.startsWith('dashboard.marketing.')) {
        entity.description = `${entity.description ?? ''} Respects marketing consent.`.trim()
      }
      if (entity.name.startsWith('bronze.hubspot.')) entity.schedule = '*/5 * * * *'
    }
    get('gold.marketing.fct_email_engagement').description =
      'One row per email engagement, for customers with consent only.'
  },
}

function load(text: string) {
  const loaded = loadDocument(text)
  if (hasErrors(loaded.diagnostics)) {
    throw new Error(`Sample data is invalid: ${loaded.diagnostics[0]?.message}`)
  }
  return loaded
}

const cache = new Map<string, Comparison>()

function versions(dataSet: DataSet) {
  if (dataSet === 'tiny') {
    return [
      load(JSON.stringify(SMALL_GRAPH.before)),
      load(JSON.stringify(SMALL_GRAPH.after)),
    ] as const
  }
  const document = JSON.parse(beforeText) as Document
  EDITS[dataSet](toolsFor(document))
  return [load(beforeText), load(JSON.stringify(document))] as const
}

export function sampleComparison(dataSet: DataSet, structureOnly: boolean): Comparison {
  const key = `${dataSet} ${structureOnly}`
  let comparison = cache.get(key)
  if (!comparison) {
    comparison = compare(...versions(dataSet), structureOnly)
    cache.set(key, comparison)
  }
  return comparison
}
