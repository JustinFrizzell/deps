import { describe, expect, it } from 'vitest'
import { create } from 'zustand'
import type { Graph } from '@/domain'
import { createViewSlice, focusTarget, type ViewSlice } from './viewSlice'

const GRAPH: Graph = {
  entities: [
    { name: 'raw.orders' },
    { name: 'staging.orders' },
    { name: 'mart.orders' },
    { name: 'mart.billing' },
  ],
  dependencies: [
    { upstream: 'raw.orders', downstream: 'staging.orders' },
    { upstream: 'staging.orders', downstream: 'mart.orders' },
  ],
}

describe('focusTarget', () => {
  it('returns null when nothing is highlighted or only an entity is selected', () => {
    expect(
      focusTarget({
        graph: GRAPH,
        focusedIds: null,
        selectedId: null,
        traceMode: null,
        searchQuery: '',
      }),
    ).toBeNull()
    expect(
      focusTarget({
        graph: GRAPH,
        focusedIds: null,
        selectedId: 'mart.orders',
        traceMode: null,
        searchQuery: '',
      }),
    ).toBeNull()
  })

  it('returns traced entities when a trace mode is active', () => {
    expect(
      focusTarget({
        graph: GRAPH,
        focusedIds: null,
        selectedId: 'mart.orders',
        traceMode: 'upstream',
        searchQuery: '',
      })?.sort(),
    ).toEqual(['mart.orders', 'raw.orders', 'staging.orders'])
  })

  it('returns matched entities when a search query is active', () => {
    expect(
      focusTarget({
        graph: GRAPH,
        focusedIds: null,
        selectedId: null,
        traceMode: null,
        searchQuery: 'billing',
      }),
    ).toEqual(['mart.billing'])
    expect(
      focusTarget({
        graph: GRAPH,
        focusedIds: null,
        selectedId: null,
        traceMode: null,
        searchQuery: 'no-such-entity',
      }),
    ).toBeNull()
  })

  it('returns null when already focused on the exact same highlighted set, and allows narrowing', () => {
    const focusedIds = ['raw.orders', 'staging.orders', 'mart.orders']
    expect(
      focusTarget({
        graph: GRAPH,
        focusedIds,
        selectedId: 'mart.orders',
        traceMode: 'upstream',
        searchQuery: '',
      }),
    ).toBeNull()
    expect(
      focusTarget({
        graph: GRAPH,
        focusedIds,
        selectedId: 'staging.orders',
        traceMode: 'upstream',
        searchQuery: '',
      })?.sort(),
    ).toEqual(['raw.orders', 'staging.orders'])
  })
})

describe('viewSlice.focus', () => {
  const createTestStore = () => create<ViewSlice>()(createViewSlice as unknown as () => ViewSlice)

  it('clears selection and trace when focusing on entities that exclude the selected entity', () => {
    const store = createTestStore()
    store.getState().select('mart.billing')
    store.getState().setTraceMode('upstream')

    store.getState().focus(['raw.orders', 'staging.orders', 'mart.orders'])

    expect(store.getState().focusedIds).toEqual(['raw.orders', 'staging.orders', 'mart.orders'])
    expect(store.getState().selectedId).toBeNull()
    expect(store.getState().traceMode).toBeNull()
  })

  it('keeps selection and trace when the selected entity is inside the focused set', () => {
    const store = createTestStore()
    store.getState().select('mart.orders')
    store.getState().setTraceMode('upstream')

    store.getState().focus(['raw.orders', 'staging.orders', 'mart.orders'])

    expect(store.getState().selectedId).toBe('mart.orders')
    expect(store.getState().traceMode).toBe('upstream')
  })
})
