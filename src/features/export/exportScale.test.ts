import { describe, expect, it } from 'vitest'
import { resolveValidScale, scaledDimensions } from './exportScale'

describe('scaledDimensions and resolveValidScale', () => {
  it('flags dimensions above 16,384 px per side', () => {
    expect(scaledDimensions({ width: 5000, height: 2000 }, 2)).toEqual({
      width: 10000,
      height: 4000,
      exceedsLimit: false,
    })
    expect(scaledDimensions({ width: 5000, height: 2000 }, 4)).toEqual({
      width: 20000,
      height: 8000,
      exceedsLimit: true,
    })
  })

  it('falls back to the highest valid scale when preferred exceeds the limit', () => {
    expect(resolveValidScale({ width: 5000, height: 2000 }, 4)).toBe(2)
    expect(resolveValidScale({ width: 10000, height: 2000 }, 2)).toBe(1)
    expect(resolveValidScale({ width: 1200, height: 800 }, 2)).toBe(2)
  })
})
