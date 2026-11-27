import type { ColourRule, PaletteColour } from './settings'

/**
 * The Palette colour of the first enabled, non-blank Colour rule whose match text the full name
 * contains, ignoring case; null when none matches.
 */
export function colourFor(name: string, rules: readonly ColourRule[]): PaletteColour | null {
  const lower = name.toLowerCase()
  const rule = rules.find(
    ({ enabled, match }) => enabled && match.trim() !== '' && lower.includes(match.toLowerCase()),
  )
  return rule?.colour ?? null
}
