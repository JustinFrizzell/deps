import { contentHash } from './contentHash'
import { KEY_PREFIX, type AppStorage } from './storage'

/** Local edits are kept for this many Original documents, most recently used first. */
export const MAX_LOCAL_EDITS = 20

const EDITS_PREFIX = `${KEY_PREFIX}local-edits:`
const INDEX_KEY = `${KEY_PREFIX}local-edits-index`

export interface LocalEdits {
  /** The applied text saved for this Original document, if any. */
  load(originalText: string): string | null
  /**
   * Returns whether the applied text was saved. If not, any version saved earlier for this Original
   * document is removed, so a reload can't bring back outdated edits.
   */
  save(originalText: string, appliedText: string): boolean
  discard(originalText: string): void
}

/**
 * Local edits stored under a key derived from the Original document's content hash and, in a
 * downloaded copy, its ID. file:// pages can share storage, so without the ID a copy would show
 * edits made later in the viewer it came from.
 */
export function createLocalEdits(storage: AppStorage, copyId: string | null = null): LocalEdits {
  const idFor = (originalText: string) => {
    const hash = contentHash(originalText)
    return copyId === null ? hash : `${hash}-${copyId}`
  }
  const readIndex = (): string[] => {
    try {
      const index: unknown = JSON.parse(storage.get(INDEX_KEY) ?? '[]')
      return Array.isArray(index) ? index.filter((id): id is string => typeof id === 'string') : []
    } catch {
      return []
    }
  }
  const writeIndex = (index: string[]) => storage.set(INDEX_KEY, JSON.stringify(index))
  const touch = (id: string) => {
    const index = [id, ...readIndex().filter((other) => other !== id)]
    for (const stale of index.splice(MAX_LOCAL_EDITS)) storage.remove(EDITS_PREFIX + stale)
    writeIndex(index)
  }
  const remove = (id: string) => {
    storage.remove(EDITS_PREFIX + id)
    writeIndex(readIndex().filter((other) => other !== id))
  }

  return {
    load: (originalText) => {
      const id = idFor(originalText)
      const text = storage.get(EDITS_PREFIX + id)
      if (text !== null) touch(id)
      return text
    },
    save: (originalText, appliedText) => {
      const id = idFor(originalText)
      const saved = storage.set(EDITS_PREFIX + id, appliedText)
      if (saved) touch(id)
      else remove(id)
      return saved
    },
    discard: (originalText) => remove(idFor(originalText)),
  }
}
