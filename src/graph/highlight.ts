import type { Highlight } from '@/domain'
import type { Core } from './cytoscape'
import { edgeId } from './elements'

export { highlightFor, type Highlight, type HighlightInput } from '@/domain'

const CLASSES = 'selected faded traced matched'

export function applyHighlight(cy: Core, { selectedId, emphasis, traced, matched }: Highlight) {
  cy.batch(() => {
    cy.elements().removeClass(CLASSES)
    if (emphasis) {
      const kept = new Set([
        ...emphasis.entities,
        ...emphasis.dependencies.map((d) => edgeId(d.upstream, d.downstream)),
      ])
      cy.elements()
        .filter((element) => !kept.has(element.id()))
        .addClass('faded')
    }
    for (const d of traced) cy.$id(edgeId(d.upstream, d.downstream)).addClass('traced')
    for (const id of matched) cy.$id(id).addClass('matched')
    if (selectedId !== null) cy.$id(selectedId).addClass('selected')
  })
}
