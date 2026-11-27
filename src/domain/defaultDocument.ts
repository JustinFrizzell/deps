import type { Document } from './types'

const DEFAULT_DOCUMENT: Document = {
  entities: [
    {
      name: 'raw.orders',
      description: 'Orders as loaded from the source system.',
      dependencies: [],
    },
    {
      name: 'mart.orders',
      description: 'Cleaned orders, ready for reporting.',
      dependencies: ['raw.orders'],
    },
  ],
}

/** Shown when nothing was injected and there are no Local edits. */
export const DEFAULT_DOCUMENT_TEXT = JSON.stringify(DEFAULT_DOCUMENT, null, 2)
