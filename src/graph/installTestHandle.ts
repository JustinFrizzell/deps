import { useAppStore } from '@/store'
import type { Core } from './cytoscape'
import { symbolId } from './elements'
import type { EdgeSnapshot, GraphSnapshot, NodeSnapshot } from './testHandle'

/** Exposes `window.__deps` when a test opted in; returns the uninstaller. */
export function installTestHandle(cy: Core, isReady: () => boolean): () => void {
  if (!window.__DEPS_TEST__) return () => {}
  window.__deps = {
    isReady,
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
        mark: (node.data('mark') as NodeSnapshot['mark'] | undefined) ?? null,
        muted: node.hasClass('muted'),
        members: (node.data('members') as string[] | undefined) ?? null,
        colours: {
          background: node.style('background-color') as string,
          border: node.style('border-color') as string,
          text: node.style('color') as string,
          stripe: node.data('stripeColour') as string,
        },
        borderStyle: node.style('border-style') as string,
        fontStyle: node.style('font-style') as string,
        outlineWidth: parseFloat(node.style('outline-width') as string),
        opacity: parseFloat(node.style('opacity') as string),
      })),
      edges: cy.edges('[!symbolOf]').map((edge) => ({
        id: edge.id(),
        source: edge.source().id(),
        target: edge.target().id(),
        classes: edge.classes(),
        mark: (edge.data('mark') as EdgeSnapshot['mark'] | undefined) ?? null,
        label: (cy.$id(symbolId(edge.id())).style('source-label') as string | undefined) ?? '',
        width: parseFloat(edge.style('width') as string),
        lineColour: edge.style('line-color') as string,
      })),
      zoom: cy.zoom(),
      pan: { ...cy.pan() },
    }),
    apply: async (text) => {
      const { editDraft, applyDraft } = useAppStore.getState()
      editDraft(text)
      if (!applyDraft()) throw new Error('The document has Validation errors')
      while (!isReady()) await new Promise((resolve) => setTimeout(resolve, 10))
    },
  }
  return () => {
    delete window.__deps
  }
}
