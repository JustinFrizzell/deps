import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react'
import { useAppStore } from '@/store'
import {
  DEFAULT_BOTTOM_MARGIN,
  DEFAULT_RIGHT,
  DEFAULT_TOP,
  placeClearOf,
  VIEWPORT_MARGIN,
  type Size,
} from './cardPlacement'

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
 * resize, keeping the header anchored when content grows, and resetting on double-click. A group's
 * card moves out of the way of its group.
 */
export function useDraggableCard(cardRef: RefObject<HTMLElement | null>) {
  const [position, setPosition] = useState<Position | null>(null)
  const [dragging, setDragging] = useState(false)
  /** Whether the press on the header has moved the card yet. */
  const [moving, setMoving] = useState(false)
  const [viewport, setViewport] = useState<Size>(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }))
  /** The card's size without a maximum height, measured when the group it keeps clear of moves. */
  const [cardSize, setCardSize] = useState<Size | null>(null)
  const hoveredGroup = useAppStore((s) => s.hoveredGroup)
  const locked = useAppStore((s) => s.card.locked)
  const releaseCard = useAppStore((s) => s.releaseCard)

  const groupBox = hoveredGroup?.box
  useLayoutEffect(() => {
    const card = cardRef.current
    if (!groupBox || !card) return
    const { maxHeight } = card.style
    card.style.maxHeight = 'none'
    const { width, height } = card.getBoundingClientRect()
    card.style.maxHeight = maxHeight
    setCardSize({ width, height })
  }, [cardRef, groupBox])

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
      setViewport({ width: window.innerWidth, height: window.innerHeight })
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
      setMoving(true)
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

  const endDrag = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (!dragOffset.current) return
      dragOffset.current = null
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId)
      }
      setDragging(false)
      if (moving) releaseCard()
      setMoving(false)
    },
    [moving, releaseCard],
  )

  const onDoubleClick = useCallback(
    (event: ReactMouseEvent<HTMLElement>) => {
      if (isInteractiveTarget(event.target)) return
      setPosition(null)
      releaseCard()
    },
    [releaseCard],
  )

  const top = position?.y ?? DEFAULT_TOP
  const bottomMargin = position ? VIEWPORT_MARGIN : DEFAULT_BOTTOM_MARGIN
  const maxHeight = Math.max(MIN_CARD_HEIGHT, viewport.height - top - bottomMargin)
  // Clear of the canvas controls, unless the window is too narrow for that.
  const right = Math.max(
    VIEWPORT_MARGIN,
    Math.min(DEFAULT_RIGHT, viewport.width - FALLBACK_CARD_WIDTH - VIEWPORT_MARGIN),
  )
  let style: CSSProperties = position
    ? { left: position.x, top, maxHeight }
    : { top, right, maxHeight }
  if (hoveredGroup && cardSize && !moving) {
    const left = position?.x ?? viewport.width - right - cardSize.width
    const clear = placeClearOf(hoveredGroup.box, { left, top, maxHeight }, cardSize, viewport)
    // With no room for it, clicks go through the card for as long as the pointer is on the group.
    style =
      clear ?? (hoveredGroup.underPointer && !locked ? { ...style, pointerEvents: 'none' } : style)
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
