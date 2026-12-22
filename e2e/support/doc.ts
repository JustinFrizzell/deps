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
