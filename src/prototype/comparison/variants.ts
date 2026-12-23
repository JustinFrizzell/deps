// PROTOTYPE
export const VARIANTS = {
  A: 'Marked graph',
  B: 'Impact only',
  C: 'Change list',
  D: 'Condensed graph',
  E: 'Impact summary',
} as const
export type VariantKey = keyof typeof VARIANTS
