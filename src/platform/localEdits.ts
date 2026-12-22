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

/** Local edits stored under a key derived from the Original document's content hash. */
export function createLocalEdits(storage: AppStorage): LocalEdits {
  const readIndex = (): string[] => {
    try {
      const index: unknown = JSON.parse(storage.get(INDEX_KEY) ?? '[]')
      return Array.isArray(index) ? index.filter((h): h is string => typeof h === 'string') : []
    } catch {
      return []
    }
  }
  const writeIndex = (index: string[]) => storage.set(INDEX_KEY, JSON.stringify(index))
  const touch = (hash: string) => {
    const index = [hash, ...readIndex().filter((h) => h !== hash)]
    for (const stale of index.splice(MAX_LOCAL_EDITS)) storage.remove(EDITS_PREFIX + stale)
    writeIndex(index)
  }
  const remove = (hash: string) => {
    storage.remove(EDITS_PREFIX + hash)
    writeIndex(readIndex().filter((h) => h !== hash))
  }

  return {
    load: (originalText) => {
      const hash = contentHash(originalText)
      const text = storage.get(EDITS_PREFIX + hash)
      if (text !== null) touch(hash)
      return text
    },
    save: (originalText, appliedText) => {
      const hash = contentHash(originalText)
      const saved = storage.set(EDITS_PREFIX + hash, appliedText)
      if (saved) touch(hash)
      else remove(hash)
      return saved
    },
    discard: (originalText) => remove(contentHash(originalText)),
  }
}
