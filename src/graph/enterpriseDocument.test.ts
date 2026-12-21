import { describe, expect, it } from 'vitest'
import { loadDocument, trace } from '@/domain'
import { enterpriseDocument } from '../../e2e/support/enterprise/enterpriseDocument'

const load = (units?: number) => loadDocument(JSON.stringify(enterpriseDocument(units)))

function islandSizes({ graph }: ReturnType<typeof load>) {
  const seen = new Set<string>()
  const sizes: number[] = []
  for (const { name } of graph.entities) {
    if (seen.has(name)) continue
    const { entities } = trace(graph, name, 'all-connected')
    entities.forEach((entity) => seen.add(entity))
    sizes.push(entities.size)
  }
  return sizes.sort((a, b) => b - a)
}

// The performance benchmark's numbers are only comparable while this shape holds.
describe('the enterprise document', () => {
  it('draws 500 entities in one large Island and several small ones, with no diagnostics', () => {
    const loaded = load()

    expect(loaded.diagnostics).toEqual([])
    expect(loaded.graph.entities).toHaveLength(500)
    expect(loaded.graph.entities.filter((entity) => entity.undocumented)).toHaveLength(17)
    expect(loaded.graph.dependencies).toHaveLength(860)
    expect(islandSizes(loaded)).toEqual([340, 60, 45, 30, 6, 5, 4, 3, 2, 1, 1, 1, 1, 1])
  })

  // After changing the document, run `pnpm test -u` to export it again.
  it('matches the exported copy', async () => {
    const json = `${JSON.stringify(enterpriseDocument(), null, 2)}\n`
    await expect(json).toMatchFileSnapshot('../../examples/enterprise-500.json')
  })

  it('scales by business unit, joining the core Islands', () => {
    const loaded = load(2)

    expect(loaded.diagnostics).toEqual([])
    expect(loaded.graph.entities).toHaveLength(1000)
    expect(islandSizes(loaded).slice(0, 3)).toEqual([680, 60, 60])
  })
})
