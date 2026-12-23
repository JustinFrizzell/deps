/** A Document's text, from entity names or [name, dependencies] pairs. */
export const doc = (...entities: (string | [name: string, dependencies: string[]])[]) =>
  JSON.stringify(
    {
      entities: entities.map((entity) => {
        const [name, dependencies] = typeof entity === 'string' ? [entity, []] : entity
        return { name, dependencies }
      }),
    },
    null,
    2,
  )

type Entry = { dependencies?: string[]; [key: string]: unknown }

/** Entities by name, each as its dependencies or its whole entry. */
export type Entities = Record<string, string[] | Entry>

/** A Document's text, with any `extra` root properties. */
export const documentText = (entities: Entities, extra: object = {}) =>
  JSON.stringify({
    entities: Object.entries(entities).map(([name, entry]) => ({
      name,
      dependencies: [],
      ...(Array.isArray(entry) ? { dependencies: entry } : entry),
    })),
    ...extra,
  })
