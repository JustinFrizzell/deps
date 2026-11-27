import type { Document, Graph, LoadResult } from './types'

// Happy path only: validation and diagnostics arrive with the document validation ticket.
export function loadDocument(text: string): LoadResult {
  const document = JSON.parse(text) as Document
  return { document, graph: buildGraph(document), diagnostics: [] }
}

function buildGraph(document: Document): Graph {
  return {
    entities: document.entities.map(({ name, description }) =>
      description === undefined ? { name } : { name, description },
    ),
    dependencies: document.entities.flatMap((entity) =>
      entity.dependencies.map((upstream) => ({ upstream, downstream: entity.name })),
    ),
  }
}
