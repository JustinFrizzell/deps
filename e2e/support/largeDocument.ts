export interface GeneratedEntity {
  name: string
  dependencies: string[]
}

/** Deterministic PRNG so every run lays out the same graph. */
function mulberry32(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * A random layered DAG like the one benchmarked in research (#4): about 1.4 dependencies per
 * entity, some spanning several layers, plus a few Undocumented entities.
 */
export function largeEntities(count: number, seed = 2000): GeneratedEntity[] {
  const random = mulberry32(seed)
  const layers = 20
  const perLayer = Math.ceil(count / layers)
  const entities: GeneratedEntity[] = []
  for (let i = 0; i < count; i++) {
    const layer = Math.floor(i / perLayer)
    const name = `layer${String(layer).padStart(2, '0')}.entity_${String(i).padStart(4, '0')}`
    const dependencies = new Set<string>()
    if (layer > 0) {
      const wanted = random() < 0.4 ? 2 : 1
      while (dependencies.size < wanted) {
        const from = Math.max(0, layer - 1 - Math.floor(random() * Math.min(layer, 3)))
        const index = from * perLayer + Math.floor(random() * perLayer)
        dependencies.add(entities[Math.min(index, i - 1)]!.name)
      }
    } else if (i % 50 === 0) {
      dependencies.add(`external.source_${String(i).padStart(4, '0')}`)
    }
    entities.push({ name, dependencies: [...dependencies] })
  }
  return entities
}
