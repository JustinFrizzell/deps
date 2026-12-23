import type { Graph } from '@/domain'

export const changesText = (count: number) => `${count} ${count === 1 ? 'Change' : 'Changes'}`

/** What the full graph of the "after" version shows. */
export const fullGraphText = (after: Graph) =>
  after.entities.length === 0
    ? 'The “after” version has no entities.'
    : 'Showing all of the “after” version, without marks.'
