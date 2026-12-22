import { describe, expect, it } from 'vitest'
import { downloadFilename } from './download'

describe('downloadFilename', () => {
  it('formats local date and time as graph-YYYY-MM-DD-HHMM with zero-padding', () => {
    const date = new Date(2026, 0, 5, 9, 7)
    expect(downloadFilename('png', date)).toBe('graph-2026-01-05-0907.png')
  })

  it('handles midnight and two-digit months/days', () => {
    const date = new Date(2026, 11, 31, 0, 0)
    expect(downloadFilename('png', date)).toBe('graph-2026-12-31-0000.png')
  })

  it('names JSON downloads in the same format', () => {
    const date = new Date(2026, 0, 5, 9, 7)
    expect(downloadFilename('json', date)).toBe('graph-2026-01-05-0907.json')
  })
})
