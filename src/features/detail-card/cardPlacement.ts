import type { Box } from '@/store'

export const VIEWPORT_MARGIN = 12
export const DEFAULT_TOP = 80
export const DEFAULT_RIGHT = 72
export const DEFAULT_BOTTOM_MARGIN = 24
/** Between the card and the group it keeps clear of. */
const GAP = 12
/** Enough height above or below the group to prefer that to beside it, over the group's causes. */
const GOOD_STRIP = 240
/** A shorter strip above or below the group is too small to be useful. */
const MIN_STRIP = 120
/** The room left for a card beside the group to get taller, where possible. */
const ROOM_TO_GROW = 320

export interface Size {
  width: number
  height: number
}

export interface Placement {
  left: number
  top: number
  maxHeight: number
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))

/**
 * Where to put a card so that it covers none of the group, or null when it fits nowhere. That is its
 * `usual` place if possible, or else above, below or beside the group. `card` is its full size,
 * without a maximum height.
 */
export function placeClearOf(
  group: Box,
  usual: Placement,
  card: Size,
  viewport: Size,
): Placement | null {
  const keepOut = {
    left: group.x - GAP,
    right: group.x + group.width + GAP,
    top: group.y - GAP,
    bottom: group.y + group.height + GAP,
  }
  const height = Math.min(card.height, usual.maxHeight)
  const beside = usual.left >= keepOut.right || usual.left + card.width <= keepOut.left
  if (beside || usual.top >= keepOut.bottom) return usual
  // Above it, and kept from growing over it.
  if (usual.top + height <= keepOut.top) {
    return { ...usual, maxHeight: Math.min(usual.maxHeight, keepOut.top - usual.top) }
  }

  // First the part of the window that is clear of the viewer's controls, then all of it.
  for (const area of [
    {
      left: VIEWPORT_MARGIN,
      right: viewport.width - DEFAULT_RIGHT,
      top: DEFAULT_TOP,
      bottom: viewport.height - DEFAULT_BOTTOM_MARGIN,
    },
    {
      left: VIEWPORT_MARGIN,
      right: viewport.width - VIEWPORT_MARGIN,
      top: VIEWPORT_MARGIN,
      bottom: viewport.height - VIEWPORT_MARGIN,
    },
  ]) {
    const roomAbove = keepOut.top - area.top
    const roomBelow = area.bottom - keepOut.bottom
    const strip = Math.max(roomAbove, roomBelow)
    const inStrip = (enough: number) =>
      area.right - area.left >= card.width && strip >= Math.min(card.height, enough)
        ? {
            left: clamp(usual.left, area.left, area.right - card.width),
            top: roomAbove >= roomBelow ? area.top : Math.max(area.top, keepOut.bottom),
            maxHeight: Math.min(strip, area.bottom - area.top),
          }
        : null
    const roomLeft = keepOut.left - area.left
    const roomRight = area.right - keepOut.right
    const besideGroup = () => {
      if (Math.max(roomLeft, roomRight) < card.width) return null
      if (area.bottom - area.top < MIN_STRIP) return null
      const room = Math.max(card.height, ROOM_TO_GROW)
      const top = clamp(group.y, area.top, Math.max(area.top, area.bottom - room))
      // Next to the group, but not outside the window when the group is.
      const left =
        roomLeft >= roomRight
          ? Math.min(keepOut.left, area.right) - card.width
          : Math.max(keepOut.right, area.left)
      return { left, top, maxHeight: area.bottom - top }
    }
    const placement = inStrip(GOOD_STRIP) ?? besideGroup() ?? inStrip(MIN_STRIP)
    if (placement) return placement
  }
  return null
}
