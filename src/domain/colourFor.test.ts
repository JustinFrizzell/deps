import { describe, expect, it } from 'vitest'
import { colourFor, DEFAULT_SETTINGS, type ColourRule } from './index'

const rules = (...overrides: Partial<ColourRule>[]): ColourRule[] =>
  overrides.map((rule) => ({ colour: 'blue', match: '', enabled: true, ...rule }))

describe('colourFor', () => {
  it('colours medallion layers out of the box', () => {
    const { colourRules } = DEFAULT_SETTINGS
    expect(colourFor('lake.bronze.orders', colourRules)).toBe('bronze')
    expect(colourFor('lake.silver.orders', colourRules)).toBe('silver')
    expect(colourFor('lake.gold.orders', colourRules)).toBe('gold')
    expect(colourFor('mart.orders', colourRules)).toBeNull()
  })

  it('matches text anywhere in the full name, ignoring case', () => {
    expect(colourFor('Sales.MART.orders', rules({ colour: 'teal', match: 'mArT.o' }))).toBe('teal')
  })

  it('returns the first matching rule in priority order', () => {
    const ordered = rules({ colour: 'purple', match: 'orders' }, { colour: 'teal', match: 'mart' })
    expect(colourFor('mart.orders', ordered)).toBe('purple')
    expect(colourFor('mart.orders', ordered.toReversed())).toBe('teal')
  })

  it('skips disabled rules', () => {
    const ordered = rules(
      { colour: 'purple', match: 'mart', enabled: false },
      { colour: 'teal', match: 'mart' },
    )
    expect(colourFor('mart.orders', ordered)).toBe('teal')
  })

  it('skips blank and whitespace-only rules, which would otherwise match everything', () => {
    const ordered = rules({ colour: 'purple', match: '' }, { colour: 'gold', match: '  ' })
    expect(colourFor('mart.orders', ordered)).toBeNull()
  })

  it('returns none when no rule matches', () => {
    expect(colourFor('mart.orders', rules({ match: 'raw' }))).toBeNull()
  })
})
