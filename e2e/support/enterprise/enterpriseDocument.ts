import type { Document, Entity } from '../../../src/domain/types'
import { ISLANDS, LAYERS, type IslandCatalogue } from './catalogue'

interface Node {
  name: string
  dependencies: string[]
}

const FILE_SUFFIX = /\.(xlsx|csv|json)$/

const expand = (short: string) =>
  short.replace(/^[a-z](?=\.)/, (letter) => LAYERS[letter as keyof typeof LAYERS])

function expandIsland({ sources, lineage }: IslandCatalogue): Node[] {
  const nodes: Node[] = []
  for (const [system, tables] of Object.entries(sources)) {
    for (const entry of tables.split(' ')) {
      const table = entry.replace('?', '')
      const source = `source.${system}.${table}`
      if (table === entry) nodes.push({ name: source, dependencies: [] })
      nodes.push({
        name: `bronze.${system}.${table.replace(FILE_SUFFIX, '')}`,
        dependencies: [source],
      })
    }
  }
  for (const line of lineage.trim().split('\n')) {
    if (line === '') continue
    const [name = '', upstream = ''] = line.split(/ <(?: |$)/)
    // File names in the legacy reports contain spaces, but only ever on the left.
    const dependencies = upstream.split(' ').filter(Boolean).map(expand)
    // Every core fact is dated, which makes dim_date the hub it is in a real star schema.
    if (/^g\.(?!hr|iot).*\.fct_/.test(name)) dependencies.push('gold.shared.dim_date')
    nodes.push({ name: expand(name), dependencies })
  }
  return nodes
}

const LAYER_DETAILS: Record<string, { summary: string; schedule: string; platform: string }> = {
  source: {
    summary: 'System of record, read only. Extracted incrementally by change data capture',
    schedule: 'continuous',
    platform: 'external',
  },
  bronze: {
    summary: 'Raw landing copy, append only and kept exactly as received',
    schedule: '*/15 * * * *',
    platform: 'lakehouse',
  },
  silver: {
    summary: 'Cleaned, typed and deduplicated, with conformed keys and data quality checks applied',
    schedule: '0 * * * *',
    platform: 'lakehouse',
  },
  gold: {
    summary: 'Business-ready dimensional model, tested against finance-approved definitions',
    schedule: '30 5 * * *',
    platform: 'lakehouse',
  },
  semantic: {
    summary: 'Certified semantic model holding the shared measures and row-level security',
    schedule: '0 6 * * *',
    platform: 'power_bi',
  },
  dashboard: {
    summary: 'Published report used in regular business reviews',
    schedule: '30 6 * * *',
    platform: 'power_bi',
  },
  ml: {
    summary: 'Machine learning output, scored in batch and monitored for drift',
    schedule: '0 4 * * *',
    platform: 'ml_platform',
  },
  export: {
    summary: 'Sent back to the operational system so teams can act on it',
    schedule: '0 7 * * *',
    platform: 'reverse_etl',
  },
  dw_legacy: {
    summary: 'On-premises warehouse object awaiting migration. Ask before changing it',
    schedule: '0 2 * * *',
    platform: 'sql_server_2012',
  },
  adhoc: {
    summary: 'Maintained by hand outside the platform',
    schedule: 'manual',
    platform: 'file_share',
  },
}

function describe({ name, dependencies }: Node, index: number): Entity {
  const [layer = '', area = '', ...rest] = name.split('.')
  const details = LAYER_DETAILS[layer]!
  const subject = (rest[0] ?? area).replace(/_/g, ' ')
  const table = rest[0] ?? area
  return {
    name,
    description: `${subject[0]!.toUpperCase()}${subject.slice(1)} for ${area.replace(/_/g, ' ')}. ${details.summary}.`,
    dependencies,
    owner: { team: `${area}-data`, channel: `#data-${area.replace(/_/g, '-')}` },
    platform: details.platform,
    schedule: details.schedule,
    tags: [layer, area, ...(index % 7 === 0 ? ['pii'] : []), ...(index % 5 === 0 ? ['sla'] : [])],
    stats: { rows: ((index * 7919) % 9973) * 1000, columns: 8 + (index % 40) },
    ...(['silver', 'gold'].includes(layer)
      ? { columns: [`${table}_key`, `${table}_id`, 'valid_from', 'valid_to', 'loaded_at'] }
      : {}),
    docs: `https://catalogue.example.com/${encodeURIComponent(name)}`,
  }
}

/** How many entities one business unit draws, Undocumented entities included. */
export const ENTERPRISE_UNIT_SIZE = 500

/**
 * A realistic end-to-end analytics estate: sources, a medallion lakehouse, semantic models,
 * dashboards, ML and exports, in one large Island and several smaller ones. One business unit
 * draws exactly 500 entities. Each further unit adds a copy whose core Island joins the first
 * unit's through its date dimension.
 */
export function enterpriseDocument(units = 1): Document {
  const unit = ISLANDS.flatMap(expandIsland)
  const nodes = Array.from({ length: units }, (_, i) => {
    if (i === 0) return unit
    const local = (name: string) => name.replace('.', `.unit${i + 1}_`)
    return unit.map(({ name, dependencies }) => ({
      name: local(name),
      dependencies: [
        ...dependencies.map(local),
        ...(name === 'gold.shared.dim_date' ? [name] : []),
      ],
    }))
  }).flat()
  return { entities: nodes.map(describe) }
}
