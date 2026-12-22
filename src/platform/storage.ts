/** localStorage, or nothing when the browser blocks it (for example by policy). */
export interface AppStorage {
  /** False when the browser blocks storage: reads return null and writes are dropped. */
  readonly available: boolean
  get(key: string): string | null
  /** Returns whether the value was written; false when storage is full or blocked. */
  set(key: string, value: string): boolean
  remove(key: string): void
  /** Removes every deps-prefixed entry from browser storage, leaving other keys untouched. */
  clearAll(): void
}

// localStorage is shared by every file:// page in a browser, so every key starts with this.
export const KEY_PREFIX = 'deps:'
const PROBE_KEY = `${KEY_PREFIX}probe`

/** Whether storage works. Full storage does: it can still be read and cleared. */
function isUsable(candidate: Storage): boolean {
  try {
    candidate.setItem(PROBE_KEY, '1')
    candidate.removeItem(PROBE_KEY)
    return true
  } catch (error) {
    // Empty storage with no room for the probe has no quota at all, which is as good as blocked.
    return isQuotaError(error) && candidate.length > 0
  }
}

const isQuotaError = (error: unknown) =>
  error instanceof DOMException &&
  (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED')

export function createStorage(getBacking: () => Storage = () => window.localStorage): AppStorage {
  let backing: Storage | null = null
  try {
    const candidate = getBacking()
    if (isUsable(candidate)) backing = candidate
  } catch {
    // Blocked: even reaching localStorage can throw.
  }
  return {
    available: backing !== null,
    get: (key) => {
      try {
        return backing?.getItem(key) ?? null
      } catch {
        return null
      }
    },
    set: (key, value) => {
      if (!backing) return false
      try {
        backing.setItem(key, value)
        return true
      } catch {
        // Full or newly blocked: the value lasts for this page only.
        return false
      }
    },
    remove: (key) => {
      try {
        backing?.removeItem(key)
      } catch {
        // Nothing to do: the value was never readable.
      }
    },
    clearAll: () => {
      if (!backing) return
      try {
        const keys: string[] = []
        for (let i = 0; i < backing.length; i++) {
          const key = backing.key(i)
          if (key?.startsWith(KEY_PREFIX)) keys.push(key)
        }
        for (const key of keys) backing.removeItem(key)
      } catch {
        // Newly blocked: nothing to clear.
      }
    },
  }
}

/** The page's storage, probed once. */
export const storage: AppStorage = createStorage()
