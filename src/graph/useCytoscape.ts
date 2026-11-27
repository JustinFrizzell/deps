import { useEffect, useRef, useState, type RefObject } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { selectResolvedTheme, useAppStore } from '@/store'
import { useRegisterGraphController } from './controller'
import { cytoscape, type Core } from './cytoscape'
import { nodeAppearance, nodeData, toElements } from './elements'
import { installTestHandle } from './installTestHandle'
import { layout, type Positions } from './layout'
import { buildStylesheet } from './stylesheet'
import { readThemeTokens } from './themeTokens'

const FIT_PADDING = 80
/** Small graphs fit at no more than this zoom, so cards stay at a readable size. */
const MAX_FIT_ZOOM = 1.25

function fitView(cy: Core, animate: boolean) {
  const box = cy.elements().boundingBox()
  if (cy.elements().empty() || box.w === 0) return
  const fitZoom = Math.min(
    (cy.width() - 2 * FIT_PADDING) / box.w,
    (cy.height() - 2 * FIT_PADDING) / box.h,
  )
  const zoom = Math.max(cy.minZoom(), Math.min(MAX_FIT_ZOOM, fitZoom))
  const pan = {
    x: cy.width() / 2 - zoom * (box.x1 + box.w / 2),
    y: cy.height() / 2 - zoom * (box.y1 + box.h / 2),
  }
  if (animate) cy.animate({ zoom, pan, duration: 250 })
  else cy.viewport({ zoom, pan })
}

/**
 * Owns the single Cytoscape instance. Separate effects keep each kind of change cheap:
 * rebuild + layout on Apply (graph), restyle on theme or settings, and (later tickets)
 * highlight classes on selection, trace or search.
 */
export function useCytoscape(container: RefObject<HTMLDivElement | null>) {
  const graph = useAppStore((s) => s.graph)
  const theme = useAppStore(selectResolvedTheme)
  const nodeSize = useAppStore((s) => s.settings.nodeSize)
  const fileExtensions = useAppStore(useShallow((s) => s.settings.fileExtensions))
  const colourRules = useAppStore((s) => s.settings.colourRules)
  const registerController = useRegisterGraphController()
  const [cy, setCy] = useState<Core | null>(null)
  const layoutPositions = useRef<Positions>({})
  const ready = useRef(false)

  // Mount: Cytoscape measures labels, so wait for the inlined fonts first.
  useEffect(() => {
    let disposed = false
    let instance: Core | undefined
    let resizeObserver: ResizeObserver | undefined
    void document.fonts.ready.then(() => {
      const element = container.current
      if (disposed || !element) return
      instance = cytoscape({
        container: element,
        minZoom: 0.05,
        maxZoom: 3,
        boxSelectionEnabled: false,
        autounselectify: true,
      })
      resizeObserver = new ResizeObserver(() => instance?.resize())
      resizeObserver.observe(element)
      setCy(instance)
    })
    return () => {
      disposed = true
      resizeObserver?.disconnect()
      instance?.destroy()
      setCy(null)
    }
  }, [container])

  useEffect(() => {
    if (!cy) return
    const unregisterController = registerController({
      fit: () => fitView(cy, true),
      zoomBy: (factor) =>
        cy.animate({
          zoom: {
            level: cy.zoom() * factor,
            renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
          },
          duration: 150,
        }),
      centre: (id) => {
        const node = cy.$id(id)
        if (node.nonempty()) cy.animate({ center: { eles: node }, duration: 300 })
      },
      resetLayout: () => {
        // Cytoscape keeps the position object it is given and mutates it on drag, so pass copies.
        cy.batch(() => {
          cy.nodes().forEach((node) => {
            const position = layoutPositions.current[node.id()]
            if (position) node.position({ ...position })
          })
        })
        fitView(cy, true)
      },
    })
    const uninstallTestHandle = installTestHandle(cy, () => ready.current)
    return () => {
      unregisterController()
      uninstallTestHandle()
    }
  }, [cy, registerController])

  // Restyle: theme tokens and Colour rules feed the stylesheet and node appearance. No layout.
  useEffect(() => {
    if (!cy) return
    const tokens = readThemeTokens()
    cy.style(buildStylesheet(tokens))
    cy.batch(() => {
      cy.nodes().forEach((node) => {
        node.data(nodeAppearance(node.id(), tokens, colourRules))
      })
    })
  }, [cy, theme, colourRules])

  // Rebuild: replace the elements, lay out, then fit. Also on settings that change node size.
  useEffect(() => {
    if (!cy) return
    let cancelled = false
    ready.current = false
    const tokens = readThemeTokens()
    // Colour rules only restyle, so read them here rather than re-laying out when they change.
    const { colourRules } = useAppStore.getState().settings
    const nodes = graph.entities.map((entity) =>
      nodeData(entity.name, tokens, { nodeSize, fileExtensions, colourRules }),
    )
    void layout({
      nodes,
      edges: graph.dependencies.map((d) => ({ source: d.upstream, target: d.downstream })),
    }).then((positions) => {
      if (cancelled) return
      layoutPositions.current = positions
      cy.batch(() => {
        cy.elements().remove()
        cy.add(toElements(graph, nodes, structuredClone(positions)))
      })
      fitView(cy, false)
      ready.current = true
    })
    return () => {
      cancelled = true
    }
  }, [cy, graph, nodeSize, fileExtensions])
}
