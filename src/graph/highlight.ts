import { dependencyKey, type Highlight } from '@/domain'
import type { Core } from './cytoscape'

export { highlightFor, type Highlight, type HighlightInput } from '@/domain'

/**
 * Sets the highlight classes, touching only elements whose classes change. Cytoscape restyles
 * every element passed to `removeClass` or `toggleClass`, even one that never had the class.
 */
export function applyHighlight(cy: Core, { selectedId, emphasis, traced, matched }: Highlight) {
  const elements = cy.elements()
  // A symbol looks as its edge does.
  const idOf = (element: { id(): string; data(name: string): unknown }) =>
    (element.data('symbolOf') as string | undefined) ?? element.id()
  const setClass = (name: string, wanted: (id: string) => boolean) => {
    const changed = elements.filter((element) => element.hasClass(name) !== wanted(idOf(element)))
    changed.toggleClass(name)
  }
  const kept =
    emphasis && new Set([...emphasis.entities, ...emphasis.dependencies.map(dependencyKey)])
  const tracedIds = new Set(traced.map(dependencyKey))
  cy.batch(() => {
    setClass('faded', (id) => kept !== null && !kept.has(id))
    setClass('traced', (id) => tracedIds.has(id))
    setClass('matched', (id) => matched.has(id))
    setClass('selected', (id) => id === selectedId)
  })
}
