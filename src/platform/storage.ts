/** localStorage, or nothing when the browser blocks it (for example by policy). */
export interface AppStorage {
  /** False when the browser blocks storage: reads return null and writes are dropped. */
  readonly available: boolean
  get(key: string): string | null
  set(key: string, value: string): void
  remove(key: string): void
  /** Removes every dep2-prefixed entry from browser storage, leaving other keys untouched. */
  clearAll(): void
}

// localStorage is shared by every file:// page in a browser, so every key starts with this.
export const KEY_PREFIX = 'dep2:'
const PROBE_KEY = `${KEY_PREFIX}probe`

export function createStorage(getBacking: () => Storage = () => window.localStorage): AppStorage {
  let backing: Storage | null = null
  try {
    const candidate = getBacking()
    candidate.setItem(PROBE_KEY, '1')
    candidate.removeItem(PROBE_KEY)
    backing = candidate
  } catch {
    backing = null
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
      try {
        backing?.setItem(key, value)
      } catch {
        // Full or newly blocked: the value lasts for this page only.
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
