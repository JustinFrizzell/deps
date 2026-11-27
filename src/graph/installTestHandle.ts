import type { Core } from './cytoscape'
import type { GraphSnapshot } from './testHandle'

/** Exposes `window.__dep2` when a test opted in; returns the uninstaller. */
export function installTestHandle(cy: Core, isReady: () => boolean): () => void {
  if (!window.__DEP2_TEST__) return () => {}
  window.__dep2 = {
    snapshot: (): GraphSnapshot => ({
      ready: isReady(),
      nodes: cy.nodes().map((node) => ({
        id: node.id(),
        label: node.data('label') as string,
        classes: node.classes(),
        position: { ...node.position() },
        renderedPosition: { ...node.renderedPosition() },
        renderedWidth: node.renderedOuterWidth(),
        renderedHeight: node.renderedOuterHeight(),
        colour: node.data('colour') as string | null,
        colours: {
          background: node.style('background-color') as string,
          border: node.style('border-color') as string,
          text: node.style('color') as string,
          stripe: node.data('stripeColour') as string,
        },
      })),
      edges: cy.edges().map((edge) => ({
        id: edge.id(),
        source: edge.source().id(),
        target: edge.target().id(),
        classes: edge.classes(),
      })),
      zoom: cy.zoom(),
      pan: { ...cy.pan() },
    }),
  }
  return () => {
    delete window.__dep2
  }
}
