import type { Highlight } from '@/domain'
import type { Core } from './cytoscape'
import { edgeId } from './elements'

export { highlightFor, type Highlight, type HighlightInput } from '@/domain'

/**
 * Sets the highlight classes, touching only elements whose classes change. Cytoscape restyles
 * every element passed to `removeClass` or `toggleClass`, even one that never had the class.
 */
export function applyHighlight(cy: Core, { selectedId, emphasis, traced, matched }: Highlight) {
  const elements = cy.elements()
  const setClass = (name: string, wanted: (id: string) => boolean) => {
    const changed = elements.filter((element) => element.hasClass(name) !== wanted(element.id()))
    changed.toggleClass(name)
  }
  const kept =
    emphasis &&
    new Set([
      ...emphasis.entities,
      ...emphasis.dependencies.map((d) => edgeId(d.upstream, d.downstream)),
    ])
  const tracedIds = new Set(traced.map((d) => edgeId(d.upstream, d.downstream)))
  cy.batch(() => {
    setClass('faded', (id) => kept !== null && !kept.has(id))
    setClass('traced', (id) => tracedIds.has(id))
    setClass('matched', (id) => matched.has(id))
    setClass('selected', (id) => id === selectedId)
  })
}
