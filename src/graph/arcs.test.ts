import { describe, expect, it } from 'vitest'
import { arcFor, type NodeBox } from './arcs'

const box = (id: string, x: number, y: number): NodeBox => ({ id, x, y, width: 200, height: 50 })
const left = box('left', 0, 0)
const right = box('right', 600, 0)

describe('arcFor', () => {
  it('leaves an edge with nothing in its way on its usual path', () => {
    expect(arcFor(left, right, [left, box('below', 300, 100), right])).toBeNull()
  })

  it('bends an edge that would pass behind an entity', () => {
    expect(arcFor(left, right, [left, box('between', 300, 0), right])).not.toBeNull()
  })

  it('bends an edge that runs right to left, which would follow its reverse', () => {
    expect(arcFor(right, left, [left, right])).not.toBeNull()
  })

  it('bends to the other side when an entity is in the way on the first', () => {
    const between = box('between', 300, 0)
    const free = arcFor(left, right, [left, between, right])!
    const side = Math.sign(free)
    const wall = [1, 2, 3].map((i) => box(`wall${i}`, 300, side * 70 * i))

    expect(Math.sign(arcFor(left, right, [left, between, ...wall, right])!)).toBe(-side)
  })
})
