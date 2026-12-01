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

describe('Local edits', () => {
  it('are kept per Original document', () => {
    const edits = createLocalEdits(createStorage(() => memoryStorage()))

    edits.save('{"entities":[]}', 'edited A')
    edits.save('{"entities":[{"name":"b","dependencies":[]}]}', 'edited B')

    expect(edits.load('{"entities":[]}')).toBe('edited A')
    expect(edits.load('{"entities":[{"name":"b","dependencies":[]}]}')).toBe('edited B')
    expect(edits.load('{"entities":[{"name":"c","dependencies":[]}]}')).toBeNull()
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

    edits.save('original', 'edited')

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
