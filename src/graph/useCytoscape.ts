import { useEffect, useRef, useState, type RefObject } from 'react'
import { shallow } from 'zustand/shallow'
import { useShallow } from 'zustand/react/shallow'
import { subgraph, type Graph } from '@/domain'
import { selectResolvedTheme, useAppStore } from '@/store'
import { useRegisterGraphController } from './controller'
import { cytoscape, type Core } from './cytoscape'
import { nodeAppearance, nodeData, toElements } from './elements'
import { applyHighlight, highlightFor } from './highlight'
import { installTestHandle } from './installTestHandle'
import { isLargeLayout, layout, type Positions } from './layout'
import { buildStylesheet } from './stylesheet'
import { readThemeTokens } from './themeTokens'

const FIT_PADDING = 80
/** Small graphs fit at no more than this zoom, so cards stay at a readable size. */
const MAX_FIT_ZOOM = 1.25

/** Resolves once the browser has painted, so an overlay shows before the main thread blocks. */
function afterNextPaint(): Promise<void> {
  return new Promise((resolve) => {
    // rAF never fires in a hidden tab, so fall back to a timeout.
    const fallback = setTimeout(resolve, 200)
    requestAnimationFrame(() =>
      setTimeout(() => {
        clearTimeout(fallback)
        resolve()
      }, 0),
    )
  })
}

/** The inputs to a rebuild and layout. */
interface LayoutKey {
  graph: Graph
  fileExtensions: readonly string[]
  focusedIds: readonly string[] | null
}

const isDrawn = (drawn: LayoutKey | null, wanted: LayoutKey) =>
  drawn !== null &&
  drawn.graph === wanted.graph &&
  shallow(drawn.fileExtensions, wanted.fileExtensions) &&
  shallow(drawn.focusedIds, wanted.focusedIds)

const wantedLayout = (): LayoutKey => {
  const { graph, settings, focusedIds } = useAppStore.getState()
  return { graph, fileExtensions: settings.fileExtensions, focusedIds }
}

const drawnGraphFor = (graph: Graph, focusedIds: readonly string[] | null): Graph =>
  focusedIds === null ? graph : subgraph(graph, new Set(focusedIds))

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
 * rebuild + layout on Apply (graph) or Focus, restyle on theme or settings, and highlight
 * classes on selection, trace or search. Returns whether a large layout is pending, for the
 * Laying out overlay.
 */
export function useCytoscape(container: RefObject<HTMLDivElement | null>) {
  const graph = useAppStore((s) => s.graph)
  const theme = useAppStore(selectResolvedTheme)
  const fileExtensions = useAppStore(useShallow((s) => s.settings.fileExtensions))
  const colourRules = useAppStore((s) => s.settings.colourRules)
  const selectedId = useAppStore((s) => s.selectedId)
  const traceMode = useAppStore((s) => s.traceMode)
  const focusedIds = useAppStore((s) => s.focusedIds)
  const searchQuery = useAppStore((s) => s.searchQuery)
  const registerController = useRegisterGraphController()
  const [cy, setCy] = useState<Core | null>(null)
  const layoutPositions = useRef<Positions>({})
  const fullLayoutCache = useRef<{
    graph: Graph
    fileExtensions: readonly string[]
    positions: Positions
  } | null>(null)
  const pendingCentreId = useRef<string | null>(null)
  /** What is currently drawn and laid out; a new object on every rebuild. */
  const [drawn, setDrawn] = useState<LayoutKey | null>(null)
  // The same, for the test handle's readiness check, which outlives renders.
  const drawnNow = useRef<LayoutKey | null>(null)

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
        if (node.nonempty()) {
          pendingCentreId.current = null
          cy.animate({ center: { eles: node }, duration: 300 })
        } else {
          // Exiting Focus restores the full graph on the next effect; centre once it is drawn.
          pendingCentreId.current = id
        }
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
    const uninstallTestHandle = installTestHandle(cy, () =>
      isDrawn(drawnNow.current, wantedLayout()),
    )
    const { select, clearSelection, hover } = useAppStore.getState()
    cy.on('tap', 'node', (event) => select(event.target.id() as string))
    cy.on('mouseover', 'node', (event) => hover(event.target.id() as string))
    cy.on('tap', (event) => {
      if (event.target === cy) clearSelection()
    })
    return () => {
      cy.removeListener('tap')
      cy.removeListener('mouseover')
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

  // Rebuild: replace the elements, lay out (or restore cached full layout), then fit.
  useEffect(() => {
    if (!cy) return
    let cancelled = false
    const tokens = readThemeTokens()
    // Colour rules only restyle, so read them here rather than re-laying out when they change.
    const { colourRules } = useAppStore.getState().settings
    const activeGraph = drawnGraphFor(graph, focusedIds)
    const nodes = activeGraph.entities.map((entity) =>
      nodeData(entity.name, tokens, { fileExtensions, colourRules }),
    )
    const edges = activeGraph.dependencies.map((d) => ({
      source: d.upstream,
      target: d.downstream,
    }))
    const cachedFull =
      focusedIds === null &&
      fullLayoutCache.current !== null &&
      fullLayoutCache.current.graph === graph &&
      shallow(fullLayoutCache.current.fileExtensions, fileExtensions)
        ? fullLayoutCache.current.positions
        : null

    const applyPositions = (positions: Positions) => {
      layoutPositions.current = positions
      cy.batch(() => {
        cy.elements().remove()
        cy.add(toElements(activeGraph, nodes, structuredClone(positions)))
      })
      fitView(cy, false)
      const centreId = pendingCentreId.current
      if (centreId !== null) {
        pendingCentreId.current = null
        const node = cy.$id(centreId)
        if (node.nonempty()) cy.animate({ center: { eles: node }, duration: 300 })
      }
      drawnNow.current = { graph, fileExtensions, focusedIds }
      setDrawn(drawnNow.current)
    }

    if (cachedFull !== null) {
      applyPositions(cachedFull)
      return
    }

    const painted = isLargeLayout(nodes.length) ? afterNextPaint() : Promise.resolve()
    void painted.then(async () => {
      if (cancelled) return
      const positions = await layout({ nodes, edges })
      if (cancelled) return
      if (focusedIds === null) {
        fullLayoutCache.current = { graph, fileExtensions, positions }
      }
      applyPositions(positions)
    })
    return () => {
      cancelled = true
    }
  }, [cy, graph, fileExtensions, focusedIds])

  // Highlight: classes only, so the viewport never moves.
  useEffect(() => {
    if (!cy || !drawn) return
    const activeGraph = drawnGraphFor(drawn.graph, drawn.focusedIds)
    applyHighlight(cy, highlightFor(activeGraph, selectedId, traceMode, searchQuery))
  }, [cy, drawn, selectedId, traceMode, searchQuery])

  const layoutPending = !isDrawn(drawn, { graph, fileExtensions, focusedIds })
  const activeCount = focusedIds === null ? graph.entities.length : focusedIds.length
  return { largeLayoutPending: layoutPending && isLargeLayout(activeCount) }
}
