import type { Mark } from '@/domain'

/** In the order that the legend lists them. */
export const MARKS: readonly Mark[] = ['added', 'removed', 'altered']

/** Drawn with each mark's colour, so that nothing relies on colour alone. */
export const MARK_SYMBOLS: Record<Mark, string> = { added: '+', removed: '−', altered: '~' }

export const MARK_LABELS: Record<Mark, string> = {
  added: 'Added',
  removed: 'Removed',
  altered: 'Altered',
}
