import { useEffect, useRef, useState, type RefObject } from 'react'
import { shallow } from 'zustand/shallow'
import { useShallow } from 'zustand/react/shallow'
import { drawsSame, visibleGraph, type Graph } from '@/domain'
import { selectResolvedTheme, useAppStore } from '@/store'
import { SYMBOLS, useComparisonView } from '@/prototype/comparison/viewStore'
import { useRegisterGraphController } from './controller'
import { cytoscape, type Core } from './cytoscape'
import { nodeAppearance, nodeCard, toElements } from './elements'
import { exportGraphPng, getExportBounds } from './exportPng'
import { applyHighlight, highlightFor } from './highlight'
import { installTestHandle } from './installTestHandle'
import { isLargeLayout, type Positions } from './dagreLayout'
import { layout } from './layout'
import { buildStylesheet } from './stylesheet'
import { readThemeTokens } from './themeTokens'

const FIT_PADDING = 80
/** Small graphs fit at no more than this zoom, so cards stay at a readable size. */
const MAX_FIT_ZOOM = 1.25

/** The inputs to a rebuild and layout. */
interface LayoutKey {
  graph: Graph
  fileExtensions: readonly string[]
  focusedIds: readonly string[] | null
}

const isDrawn = (drawn: LayoutKey | null, wanted: LayoutKey) =>
  drawn !== null &&
  drawsSame(drawn.graph, wanted.graph) &&
  shallow(drawn.fileExtensions, wanted.fileExtensions) &&
  shallow(drawn.focusedIds, wanted.focusedIds)

const wantedLayout = (): LayoutKey => {
  const { graph, settings, focusedIds } = useAppStore.getState()
  return { graph, fileExtensions: settings.fileExtensions, focusedIds }
}

/** False for an entity still on screen only because the layout that removes it is running. */
function isWanted(id: string): boolean {
  const { graph, focusedIds } = useAppStore.getState()
  return visibleGraph(graph, focusedIds).entities.some((entity) => entity.name === id)
}

function centreNode(cy: Core, id: string): boolean {
  const node = cy.$id(id)
  if (node.empty()) return false
  cy.animate({ center: { eles: node }, duration: 300 })
  return true
}

/** Highlights the drawn graph, from the store's current selection, trace and search. */
function highlightDrawn(cy: Core, drawn: LayoutKey) {
  const activeGraph = visibleGraph(drawn.graph, drawn.focusedIds)
  const highlight = highlightFor(activeGraph, useAppStore.getState())
  // PROTOTYPE: a Comparison's own emphasis, unless a trace or search has replaced it.
  const comparison = useComparisonView.getState().view
  applyHighlight(cy, {
    ...highlight,
    emphasis: highlight.emphasis ?? comparison?.emphasis ?? null,
  })
}

/** PROTOTYPE: marks the drawn elements that a Comparison changed or shows only for context. */
function markComparison(cy: Core) {
  const view = useComparisonView.getState().view
  if (!view) return
  cy.nodes().forEach((node) => {
    const mark = view.entityMarks.get(node.id())
    if (mark) node.addClass(mark)
    else if (view.groups.has(node.id())) node.addClass('group')
    else if (view.context.has(node.id())) node.addClass('context')
  })
  cy.edges().forEach((edge) => {
    const mark = view.dependencyMarks.get(edge.id())
    if (mark) edge.addClass(mark)
  })
}

/** Runs `callback` once the browser has painted the next frame; returns a canceller. */
function afterNextPaint(callback: () => void): () => void {
  let timeout: ReturnType<typeof setTimeout> | undefined
  const frame = requestAnimationFrame(() => {
    timeout = setTimeout(callback)
  })
  return () => {
    cancelAnimationFrame(frame)
    clearTimeout(timeout)
  }
}

function fitView(cy: Core, animate: boolean, only: ReadonlySet<string> | null = null) {
  // PROTOTYPE: variant C resizes the canvas just before fitting.
  if (useComparisonView.getState().view) cy.resize()
  // Edges run between ranks, inside the nodes' box. Measuring them would compute every path here
  // and again on the next frame.
  const fitted = only ? cy.nodes().filter((node) => only.has(node.id())) : cy.nodes()
  const box = fitted.boundingBox()
  if (cy.nodes().empty() || box.w === 0) return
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
  else {
    // A running animation would overwrite the new viewport.
    cy.stop(true)
    cy.viewport({ zoom, pan })
  }
}

/**
 * Owns the single Cytoscape instance. Separate effects keep each kind of change cheap:
 * rebuild + layout on Apply (graph) or Focus, restyle on theme or settings, and highlight
 * classes on selection, trace or search. Returns whether a large layout is pending, for the
 * Laying out overlay.
 */
export function useCytoscape(
  container: RefObject<HTMLDivElement | null>,
  onContextTarget?: (entityId: string | null) => void,
) {
  const onContextTargetRef = useRef(onContextTarget)
  useEffect(() => {
    onContextTargetRef.current = onContextTarget
  }, [onContextTarget])
  const graph = useAppStore((s) => s.graph)
  const theme = useAppStore(selectResolvedTheme)
  const fileExtensions = useAppStore(useShallow((s) => s.settings.fileExtensions))
  const colourRules = useAppStore((s) => s.settings.colourRules)
  const selectedId = useAppStore((s) => s.selectedId)
  const traceMode = useAppStore((s) => s.traceMode)
  const focusedIds = useAppStore((s) => s.focusedIds)
  const searchQuery = useAppStore((s) => s.searchQuery)
  const comparisonView = useComparisonView((s) => s.view)
  const registerController = useRegisterGraphController()
  const [cy, setCy] = useState<Core | null>(null)
  const fullLayoutCache = useRef<{
    graph: Graph
    fileExtensions: readonly string[]
    positions: Positions
  } | null>(null)
  const pendingCentreId = useRef<string | null>(null)
  /**
   * What is currently drawn and laid out; a new object on every rebuild. Its graph can be older
   * than the store's when only descriptions have changed since.
   */
  const [drawn, setDrawn] = useState<LayoutKey | null>(null)
  // The same, for the rebuild effect and the test handle's readiness check.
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
        wheelSensitivity: 1.2,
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
      // A new instance starts empty, so nothing is drawn any more.
      drawnNow.current = null
      setDrawn(null)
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
        const centred = centreNode(cy, id)
        // Exiting Focus or a running layout is about to redraw and refit; centre after that.
        const settled = centred && isDrawn(drawnNow.current, wantedLayout())
        pendingCentreId.current = settled ? null : id
      },
      exportBounds: () => getExportBounds(cy),
      exportPng: (options) => exportGraphPng(cy, options),
    })
    const uninstallTestHandle = installTestHandle(cy, () =>
      isDrawn(drawnNow.current, wantedLayout()),
    )
    const { select, clearSelection, hover } = useAppStore.getState()
    const ifWanted = (act: (id: string) => void) => (event: { target: { id(): string } }) => {
      const id = event.target.id()
      if (isWanted(id)) act(id)
    }
    cy.on('tap', 'node', ifWanted(select))
    cy.on('mouseover', 'node', ifWanted(hover))
    cy.on('tap', (event) => {
      if (event.target === cy) clearSelection()
    })
    const reportContextTarget = (event: { target: unknown }) => {
      const target = event.target as { isNode?: () => boolean; id?: () => string }
      const id = target !== cy && target.isNode?.() ? (target.id?.() ?? null) : null
      onContextTargetRef.current?.(id !== null && isWanted(id) ? id : null)
    }
    cy.on('cxttapstart', reportContextTarget)
    cy.on('cxttap', reportContextTarget)
    return () => {
      cy.removeListener('tap')
      cy.removeListener('mouseover')
      cy.removeListener('cxttapstart')
      cy.removeListener('cxttap')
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

  // Rebuild: replace the elements, lay out (or restore cached full layout), then fit. Skipped
  // when the same graph is already drawn, such as after saving only a description.
  useEffect(() => {
    if (!cy) return
    const centrePending = () => {
      const id = pendingCentreId.current
      pendingCentreId.current = null
      if (id !== null) centreNode(cy, id)
    }
    if (isDrawn(drawnNow.current, { graph, fileExtensions, focusedIds })) {
      centrePending()
      return
    }
    const activeGraph = visibleGraph(graph, focusedIds)
    const comparison = useComparisonView.getState().view
    const cards = activeGraph.entities.map((entity) => {
      const card = nodeCard(entity.name, fileExtensions)
      // PROTOTYPE: changed entities carry a symbol as well as a colour.
      const mark = comparison?.entityMarks.get(entity.name)
      return mark
        ? { ...card, label: `${SYMBOLS[mark]}  ${card.label}`, width: card.width + 16 }
        : card
    })
    const edges = activeGraph.dependencies.map((d) => ({
      source: d.upstream,
      target: d.downstream,
    }))
    const cachedFull =
      focusedIds === null &&
      fullLayoutCache.current !== null &&
      drawsSame(fullLayoutCache.current.graph, graph) &&
      shallow(fullLayoutCache.current.fileExtensions, fileExtensions)
        ? fullLayoutCache.current.positions
        : null

    const applyPositions = (positions: Positions) => {
      const next: LayoutKey = { graph, fileExtensions, focusedIds }
      // Read now, as the theme or Colour rules may have changed while the layout ran.
      const tokens = readThemeTokens()
      const { colourRules } = useAppStore.getState().settings
      const nodes = cards.map((card) => ({
        ...card,
        ...nodeAppearance(card.id, tokens, colourRules),
      }))
      cy.batch(() => {
        cy.elements().remove()
        cy.add(toElements(activeGraph, nodes, structuredClone(positions)))
        markComparison(cy)
        // In the same batch, so each element is styled once.
        highlightDrawn(cy, next)
      })
      fitView(cy, false, useComparisonView.getState().view?.fitTo)
      centrePending()
      drawnNow.current = next
      setDrawn(next)
    }

    if (cachedFull !== null) {
      applyPositions(cachedFull)
      return
    }

    const abort = new AbortController()
    void layout(
      { nodes: cards.map(({ id, width, height }) => ({ id, width, height })), edges },
      abort.signal,
    ).then(
      (positions) => {
        if (abort.signal.aborted) return
        if (focusedIds === null) {
          fullLayoutCache.current = { graph, fileExtensions, positions }
        }
        applyPositions(positions)
      },
      (error: unknown) => {
        if (!abort.signal.aborted) throw error
      },
    )
    return () => abort.abort()
  }, [cy, graph, fileExtensions, focusedIds])

  // Highlight: classes only, so the viewport never moves.
  useEffect(() => {
    if (cy && drawn) highlightDrawn(cy, drawn)
  }, [cy, drawn, selectedId, traceMode, comparisonView])

  // PROTOTYPE: switching between variants that draw the same graph only moves the viewport.
  useEffect(() => {
    if (cy && comparisonView && isDrawn(drawnNow.current, wantedLayout())) {
      fitView(cy, false, comparisonView.fitTo)
    }
  }, [cy, comparisonView])

  // A search restyles most of the graph, so show the typed letter first. Typing on before then
  // drops the outdated highlight.
  useEffect(() => {
    if (cy && drawn) return afterNextPaint(() => highlightDrawn(cy, drawn))
  }, [cy, drawn, searchQuery])

  const layoutPending = !isDrawn(drawn, { graph, fileExtensions, focusedIds })
  const activeCount = focusedIds === null ? graph.entities.length : focusedIds.length
  return { largeLayoutPending: layoutPending && isLargeLayout(activeCount) }
}
