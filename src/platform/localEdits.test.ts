import { describe, expect, it } from 'vitest'
import { createLocalEdits } from './localEdits'
import { createStorage } from './storage'

/** An in-memory stand-in for the browser's localStorage. */
function memoryStorage(): Storage {
  const items = new Map<string, string>()
  return {
    get length() {
      return items.size
    },
    key: (index) => [...items.keys()][index] ?? null,
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, String(value)),
    removeItem: (key) => void items.delete(key),
    clear: () => items.clear(),
  }
}

function blockedStorage(): Storage {
  const deny = () => {
    throw new DOMException('The operation is insecure.', 'SecurityError')
  }
  return { length: 0, key: deny, getItem: deny, setItem: deny, removeItem: deny, clear: deny }
}

/** In-memory storage that throws the browser's quota error for writes `isFull` picks out. */
function fullStorage(isFull: (key: string, value: string) => boolean): Storage {
  const backing = memoryStorage()
  const setItem = backing.setItem
  backing.setItem = (key, value) => {
    if (isFull(key, value)) throw new DOMException('Full.', 'QuotaExceededError')
    setItem(key, value)
  }
  return backing
}

describe('Local edits', () => {
  it('are kept per Original document', () => {
    const edits = createLocalEdits(createStorage(() => memoryStorage()))

    edits.save('{"entities":[]}', 'edited A')
    edits.save('{"entities":[{"name":"b","dependencies":[]}]}', 'edited B')

    expect(edits.load('{"entities":[]}')).toBe('edited A')
    expect(edits.load('{"entities":[{"name":"b","dependencies":[]}]}')).toBe('edited B')
    expect(edits.load('{"entities":[{"name":"c","dependencies":[]}]}')).toBeNull()
  })

  it('are kept apart for each downloaded copy, even of the same Original document', () => {
    const backing = memoryStorage()
    const editsIn = (copyId: string | null) =>
      createLocalEdits(
        createStorage(() => backing),
        copyId,
      )
    editsIn(null).save('original', 'edited')
    editsIn('a').save('original', 'edited in a')

    expect(editsIn('b').load('original')).toBeNull()
    editsIn('b').save('original', 'edited in b')
    editsIn('b').discard('original')

    expect(editsIn(null).load('original')).toBe('edited')
    expect(editsIn('a').load('original')).toBe('edited in a')
  })

  it('still load from the key used for a file without a copy ID', () => {
    const backing = memoryStorage()
    backing.setItem('deps:local-edits:1ead7bb0e5d9d8', 'edited')

    expect(createLocalEdits(createStorage(() => backing)).load('{"entities":[]}')).toBe('edited')
  })

  it('survive a new page on the same storage', () => {
    const backing = memoryStorage()
    createLocalEdits(createStorage(() => backing)).save('original', 'edited')

    expect(createLocalEdits(createStorage(() => backing)).load('original')).toBe('edited')
  })

  it('can be discarded', () => {
    const edits = createLocalEdits(createStorage(() => memoryStorage()))
    edits.save('original', 'edited')

    edits.discard('original')

    expect(edits.load('original')).toBeNull()
  })

  it('keeps only the 20 most recently used Original documents', () => {
    const backing = memoryStorage()
    const edits = createLocalEdits(createStorage(() => backing))
    for (let i = 0; i < 20; i++) edits.save(`original ${i}`, `edited ${i}`)
    edits.load('original 0')

    edits.save('original 20', 'edited 20')

    expect(edits.load('original 0')).toBe('edited 0')
    expect(edits.load('original 1')).toBeNull()
    expect(edits.load('original 20')).toBe('edited 20')
    expect(backing.length).toBeLessThanOrEqual(21)
  })

  it('report a failed save and remove the outdated version', () => {
    const backing = fullStorage((_, value) => value === 'too big')
    const edits = createLocalEdits(createStorage(() => backing))

    expect(edits.save('original', 'older edits')).toBe(true)
    expect(edits.save('original', 'too big')).toBe(false)

    expect(edits.load('original')).toBeNull()
    expect(edits.save('original', 'newer edits')).toBe(true)
    expect(edits.load('original')).toBe('newer edits')
  })

  it('keep those of every other Original document when a save fails', () => {
    const backing = fullStorage((_, value) => value === 'too big')
    const edits = createLocalEdits(createStorage(() => backing))
    for (let i = 0; i < 20; i++) edits.save(`original ${i}`, `edited ${i}`)

    expect(edits.save('original 20', 'too big')).toBe(false)

    for (let i = 0; i < 20; i++) expect(edits.load(`original ${i}`)).toBe(`edited ${i}`)
  })

  it('still load, and drop an outdated version, when storage was already full on opening', () => {
    let full = false
    const backing = fullStorage(() => full)
    createLocalEdits(createStorage(() => backing)).save('original', 'older edits')
    full = true

    const storage = createStorage(() => backing)
    const edits = createLocalEdits(storage)

    expect(storage.available).toBe(true)
    expect(edits.load('original')).toBe('older edits')
    expect(edits.save('original', 'newer edits')).toBe(false)
    expect(edits.load('original')).toBeNull()
  })

  it('leaves other keys in the storage alone', () => {
    const backing = memoryStorage()
    backing.setItem('deps:theme', 'dark')
    backing.setItem('someone-else', 'x')
    const edits = createLocalEdits(createStorage(() => backing))

    for (let i = 0; i < 25; i++) edits.save(`original ${i}`, `edited ${i}`)

    expect(backing.getItem('deps:theme')).toBe('dark')
    expect(backing.getItem('someone-else')).toBe('x')
  })
})

describe('storage', () => {
  it('reports itself unavailable when the browser blocks it, and does nothing', () => {
    const storage = createStorage(blockedStorage)
    const edits = createLocalEdits(storage)

    expect(edits.save('original', 'edited')).toBe(false)

    expect(storage.available).toBe(false)
    expect(edits.load('original')).toBeNull()
  })

  it('reports itself unavailable when localStorage cannot even be reached', () => {
    const storage = createStorage(() => {
      throw new DOMException('The operation is insecure.', 'SecurityError')
    })

    expect(storage.available).toBe(false)
    expect(storage.get('deps:theme')).toBeNull()
  })

  it('is available when it works', () => {
    const storage = createStorage(() => memoryStorage())

    storage.set('deps:theme', 'dark')

    expect(storage.available).toBe(true)
    expect(storage.get('deps:theme')).toBe('dark')
  })

  it('clearAll removes all deps-prefixed keys and leaves other keys alone', () => {
    const backing = memoryStorage()
    backing.setItem('deps:theme', 'dark')
    backing.setItem('deps:local-edits-index', '["abc"]')
    backing.setItem('deps:local-edits:abc', '{"entities":[]}')
    backing.setItem('other-app:key', 'keep')
    const storage = createStorage(() => backing)

    storage.clearAll()

    expect(backing.getItem('deps:theme')).toBeNull()
    expect(backing.getItem('deps:local-edits-index')).toBeNull()
    expect(backing.getItem('deps:local-edits:abc')).toBeNull()
    expect(backing.getItem('other-app:key')).toBe('keep')
  })
})
