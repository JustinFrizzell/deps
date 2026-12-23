import type { EdgeData } from './elements'
import { edgePath, type NodeBox, type Point } from './arcs'

/** The least space between a symbol and the ends of its edge, where the arrow is. */
const END_GAP = 20
const STEP = 5
/** Half the size of a symbol on its background, with half the width of a line. */
const REACH = { x: 11, y: 15 }

interface Spot {
  offset: number
  at: Point
}

/** The points along the path where its symbol could go, best first. */
function spotsOn(path: readonly Point[], nearTarget: boolean): Spot[] {
  const lengths = path.slice(1).map((p, i) => Math.hypot(p.x - path[i]!.x, p.y - path[i]!.y))
  const total = lengths.reduce((sum, length) => sum + length, 0)
  const at = (offset: number): Point => {
    let left = offset
    let i = 0
    while (i < lengths.length - 1 && left > lengths[i]!) left -= lengths[i++]!
    const [from, to] = [path[i]!, path[i + 1]!]
    const t = left / (lengths[i]! || 1)
    return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }
  }
  const last = Math.max(0, total - 2 * END_GAP)
  return Array.from({ length: Math.floor(last / STEP) + 1 }, (_, i) => {
    const offset = nearTarget ? Math.max(0, total - END_GAP - i * STEP) : END_GAP + i * STEP
    return { offset, at: at(offset) }
  })
}

/** Whether a line from `p` to `q` reaches the rectangle around `centre`. */
function reaches(p: Point, q: Point, centre: Point): boolean {
  // Clips the line to the rectangle, one axis at a time.
  let [start, end] = [0, 1]
  for (const axis of ['x', 'y'] as const) {
    const delta = q[axis] - p[axis]
    const near = centre[axis] - REACH[axis] - p[axis]
    const far = centre[axis] + REACH[axis] - p[axis]
    if (delta === 0) {
      if (near > 0 || far < 0) return false
      continue
    }
    start = Math.max(start, Math.min(near / delta, far / delta))
    end = Math.min(end, Math.max(near / delta, far / delta))
  }
  return start <= end
}

const covers = (path: readonly Point[], at: Point) =>
  path.some((p, i) => i > 0 && reaches(path[i - 1]!, p, at))

/** The rectangle that a symbol on the path stays in. */
function boundsOf(path: readonly Point[]) {
  const [xs, ys] = [path.map((p) => p.x), path.map((p) => p.y)]
  return {
    left: Math.min(...xs) - REACH.x,
    right: Math.max(...xs) + REACH.x,
    top: Math.min(...ys) - REACH.y,
    bottom: Math.max(...ys) + REACH.y,
  }
}

/**
 * Where to put each changed Dependency's symbol, as a distance along its edge by the edge's id. Edges
 * share their path where they fan out or in. So a symbol goes where no other changed Dependency
 * runs, or else none with another mark, or else anywhere that no other symbol is.
 */
export function placeSymbols(
  edges: readonly EdgeData[],
  boxes: ReadonlyMap<string, NodeBox>,
): Map<string, number> {
  const outgoing = new Map<string, number>()
  const incoming = new Map<string, number>()
  for (const { source, target } of edges) {
    outgoing.set(source, (outgoing.get(source) ?? 0) + 1)
    incoming.set(target, (incoming.get(target) ?? 0) + 1)
  }
  const routes = edges
    .filter(({ mark }) => mark)
    .map(({ id, source, target, mark, arc }) => {
      const path = edgePath(boxes.get(source)!, boxes.get(target)!, arc ?? null)
      // By the end that the edge is more likely to have to itself.
      const nearTarget = arc === undefined && incoming.get(target)! <= outgoing.get(source)!
      return { id, mark, path, bounds: boundsOf(path), spots: spotsOn(path, nearTarget) }
    })
  type Route = (typeof routes)[number]
  const boxList = [...boxes.values()]
  const placed: Point[] = []
  const offsets = new Map<string, number>()

  const isFree = ({ x, y }: Point) =>
    !placed.some((p) => Math.abs(p.x - x) < 2 * REACH.x && Math.abs(p.y - y) < 2 * REACH.y) &&
    !boxList.some(
      (box) =>
        Math.abs(box.x - x) < box.width / 2 + REACH.x &&
        Math.abs(box.y - y) < box.height / 2 + REACH.y,
    )
  const put = ({ id }: Route, { offset, at }: Spot) => {
    offsets.set(id, offset)
    placed.push(at)
  }
  /** Puts what it can where nothing else is, and none of the paths to avoid. Returns the rest. */
  const place = (pending: Route[], avoids: (route: Route, other: Route) => boolean) =>
    pending.filter((route) => {
      const { left, right, top, bottom } = route.bounds
      const avoided = routes.filter(
        (other) =>
          other !== route &&
          avoids(route, other) &&
          // Few of a large graph's edges are anywhere near.
          other.bounds.left < right &&
          other.bounds.right > left &&
          other.bounds.top < bottom &&
          other.bounds.bottom > top,
      )
      const spot = route.spots.find(
        ({ at }) => isFree(at) && !avoided.some(({ path }) => covers(path, at)),
      )
      if (spot) put(route, spot)
      return !spot
    })

  let pending = place(routes, () => true)
  pending = place(pending, (route, other) => route.mark !== other.mark)
  pending = place(pending, () => false)
  // No room, so as far from the other symbols as possible.
  const distance = ({ x, y }: Point) =>
    Math.min(...placed.map((p) => Math.max(Math.abs(p.x - x), Math.abs(p.y - y))))
  for (const route of pending) {
    put(
      route,
      route.spots.reduce((best, spot) => (distance(spot.at) > distance(best.at) ? spot : best)),
    )
  }
  return offsets
}
