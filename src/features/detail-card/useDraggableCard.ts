import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react'

const VIEWPORT_MARGIN = 12
const DEFAULT_TOP = 80
const DEFAULT_RIGHT = 72
const DEFAULT_BOTTOM_MARGIN = 24
const MIN_CARD_HEIGHT = 180
const FALLBACK_CARD_WIDTH = 352

interface Position {
  x: number
  y: number
}

function isInteractiveTarget(target: EventTarget | null): boolean {
  return (
    target instanceof Element &&
    target.closest('button, a, input, textarea, [role="button"]') !== null
  )
}

/**
 * Manages dragging a floating card by its header, clamping it inside the viewport on drag and
 * resize, keeping the header anchored when content grows, and resetting on double-click.
 */
export function useDraggableCard(cardRef: RefObject<HTMLElement | null>) {
  const [position, setPosition] = useState<Position | null>(null)
  const [dragging, setDragging] = useState(false)
  const [viewportHeight, setViewportHeight] = useState(() =>
    typeof window === 'undefined' ? 800 : window.innerHeight,
  )

  const dragOffset = useRef<{ dx: number; dy: number } | null>(null)

  const clampPosition = useCallback((x: number, y: number, cardWidth: number): Position => {
    const maxX = Math.max(VIEWPORT_MARGIN, window.innerWidth - cardWidth - VIEWPORT_MARGIN)
    const maxY = Math.max(VIEWPORT_MARGIN, window.innerHeight - MIN_CARD_HEIGHT - VIEWPORT_MARGIN)
    return {
      x: Math.min(Math.max(VIEWPORT_MARGIN, x), maxX),
      y: Math.min(Math.max(VIEWPORT_MARGIN, y), maxY),
    }
  }, [])

  useEffect(() => {
    const onResize = () => {
      setViewportHeight(window.innerHeight)
      setPosition((prev) => {
        if (!prev) return null
        const width = cardRef.current?.getBoundingClientRect().width || FALLBACK_CARD_WIDTH
        return clampPosition(prev.x, prev.y, width)
      })
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [cardRef, clampPosition])

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0 || isInteractiveTarget(event.target)) return
      const card = cardRef.current
      if (!card) return
      const rect = card.getBoundingClientRect()
      dragOffset.current = {
        dx: event.clientX - rect.left,
        dy: event.clientY - rect.top,
      }
      event.currentTarget.setPointerCapture(event.pointerId)
      setDragging(true)
    },
    [cardRef],
  )

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (!dragOffset.current) return
      const width = cardRef.current?.getBoundingClientRect().width || FALLBACK_CARD_WIDTH
      setPosition(
        clampPosition(
          event.clientX - dragOffset.current.dx,
          event.clientY - dragOffset.current.dy,
          width,
        ),
      )
    },
    [cardRef, clampPosition],
  )

  const endDrag = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (!dragOffset.current) return
    dragOffset.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
    setDragging(false)
  }, [])

  const onDoubleClick = useCallback((event: ReactMouseEvent<HTMLElement>) => {
    if (isInteractiveTarget(event.target)) return
    setPosition(null)
  }, [])

  const style: CSSProperties = position
    ? {
        left: position.x,
        top: position.y,
        maxHeight: Math.max(MIN_CARD_HEIGHT, viewportHeight - position.y - VIEWPORT_MARGIN),
      }
    : {
        top: DEFAULT_TOP,
        right: DEFAULT_RIGHT,
        maxHeight: Math.max(MIN_CARD_HEIGHT, viewportHeight - DEFAULT_TOP - DEFAULT_BOTTOM_MARGIN),
      }

  return {
    dragging,
    style,
    headerProps: {
      onPointerDown,
      onPointerMove,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
      onDoubleClick,
    },
  }
}
