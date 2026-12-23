/** A drawn entity's card, by its centre. */
export interface NodeBox {
  id: string
  x: number
  y: number
  width: number
  height: number
}

export interface Point {
  x: number
  y: number
}

/** How far an arc's control point may be from the line between the ends' centres. */
const DISTANCES = [70, 110, 160, 220, 290, 370]
/** Space kept between an arc and the entities it goes round. */
const CLEARANCE = 8
const SAMPLES = 24

const contains = ({ x, y, width, height }: NodeBox, point: Point) =>
  Math.abs(point.x - x) < width / 2 + CLEARANCE && Math.abs(point.y - y) < height / 2 + CLEARANCE

/** Where the line from the box's centre towards `point` leaves the box. */
function borderPoint({ x, y, width, height }: NodeBox, point: Point): Point {
  const dx = point.x - x
  const dy = point.y - y
  const scale = Math.min(1, 1 / Math.max(Math.abs(dx) / (width / 2), Math.abs(dy) / (height / 2)))
  return { x: x + dx * scale, y: y + dy * scale }
}

/** The usual path of an edge: across, up or down halfway between the cards, and across again. */
function usualPath(
  from: NodeBox,
  to: NodeBox,
): [start: Point, turn: Point, turn: Point, end: Point] {
  const start = from.x + from.width / 2
  const end = to.x - to.width / 2
  const turn = (start + end) / 2
  return [
    { x: start, y: from.y },
    { x: turn, y: from.y },
    { x: turn, y: to.y },
    { x: end, y: to.y },
  ]
}

function usualPathHits(from: NodeBox, to: NodeBox, other: NodeBox): boolean {
  const [{ x: start }, { x: turn }, , { x: end }] = usualPath(from, to)
  const crosses = (x1: number, x2: number, y1: number, y2: number) =>
    x1 < other.x + other.width / 2 &&
    x2 > other.x - other.width / 2 &&
    Math.min(y1, y2) < other.y + other.height / 2 &&
    Math.max(y1, y2) > other.y - other.height / 2
  return (
    crosses(start, turn, from.y, from.y) ||
    crosses(turn, turn, from.y, to.y) ||
    crosses(turn, end, to.y, to.y)
  )
}

function arcPoints(from: NodeBox, to: NodeBox, distance: number): Point[] {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const length = Math.hypot(dx, dy) || 1
  // The same side and base line as Cytoscape's `control-point-distances` with
  // `edge-distances: node-position`.
  const control = {
    x: (from.x + to.x) / 2 - (dy / length) * distance,
    y: (from.y + to.y) / 2 + (dx / length) * distance,
  }
  const start = borderPoint(from, control)
  const end = borderPoint(to, control)
  return Array.from({ length: SAMPLES + 1 }, (_, i) => {
    const t = i / SAMPLES
    const at = (a: number, b: number, c: number) =>
      (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t ** 2 * c
    return { x: at(start.x, control.x, end.x), y: at(start.y, control.y, end.y) }
  })
}

/** The points that an edge goes through, given what `arcFor` returned for it. */
export const edgePath = (from: NodeBox, to: NodeBox, arc: number | null): Point[] =>
  arc === null ? usualPath(from, to) : arcPoints(from, to, arc)

/**
 * How far to bend an edge so that it can be seen, as a signed control point distance, or null when
 * its usual path is clear. On its usual path, an edge that passes an entity is hidden behind it and
 * seems to start or end there, and one that runs right to left (part of a cycle) follows its
 * reverse. Picks the smallest bend that is clear of every entity, or else of the most.
 */
export function arcFor(from: NodeBox, to: NodeBox, boxes: readonly NodeBox[]): number | null {
  const others = boxes.filter((b) => b.id !== from.id && b.id !== to.id)
  if (from.x < to.x && !others.some((other) => usualPathHits(from, to, other))) return null
  let best = { distance: DISTANCES[0]!, hits: Infinity }
  for (const distance of DISTANCES.flatMap((d) => [d, -d])) {
    const points = arcPoints(from, to, distance)
    const hits = others.filter((other) => points.some((p) => contains(other, p))).length
    if (hits < best.hits) best = { distance, hits }
    if (hits === 0) break
  }
  return best.distance
}
