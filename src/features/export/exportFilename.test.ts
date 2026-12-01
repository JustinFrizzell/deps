import { describe, expect, it } from 'vitest'
import { formatExportFilename, resolveValidScale, scaledDimensions } from './exportFilename'

describe('formatExportFilename', () => {
  it('formats local date and time as graph-YYYY-MM-DD-HHMM.png with zero-padding', () => {
    const date = new Date(2026, 0, 5, 9, 7)
    expect(formatExportFilename(date)).toBe('graph-2026-01-05-0907.png')
  })

  it('handles midnight and two-digit months/days', () => {
    const date = new Date(2026, 11, 31, 0, 0)
    expect(formatExportFilename(date)).toBe('graph-2026-12-31-0000.png')
  })
})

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
