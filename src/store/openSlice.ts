import type { StateCreator } from 'zustand'
import { hasErrors, loadDocument } from '@/domain'
import { appliedState, selectHasLocalEdits } from './documentSlice'
import type { AppState } from './index'

export interface OpenSlice {
  /** A valid Document waiting for the user to agree to replace their Local edits, or null. */
  pendingOpenText: string | null
  /** Why a file couldn't be opened, or null. */
  openMessage: string | null
  setOpenMessage(message: string | null): void
  /**
   * Opens a Document: straight away if it is valid and there are no Local edits to replace,
   * otherwise by asking first or, with Validation errors, by showing it in the editor as the
   * draft. Returns whether it was opened straight away.
   */
  openDocument(text: string): boolean
  /** Opens the pending Document, replacing the Local edits. */
  confirmOpen(): void
  /** Drops the pending Document, keeping everything as it was. */
  cancelOpen(): void
}

/** The opened text applied, with a clean view: nothing carries over from the last Document. */
function openedState(text: string, loaded = loadDocument(text)) {
  return {
    ...appliedState(text, loaded),
    pendingOpenText: null,
    selectedId: null,
    traceMode: null,
    focusedIds: null,
    searchQuery: '',
    hoveredId: null,
    card: { locked: false, visible: false },
    cardEdit: null,
    deleteTarget: null,
  }
}

export const createOpenSlice: StateCreator<AppState, [], [], OpenSlice> = (set, get) => ({
  pendingOpenText: null,
  openMessage: null,
  setOpenMessage: (openMessage) => set({ openMessage }),
  openDocument: (text) => {
    const loaded = loadDocument(text)
    if (hasErrors(loaded.diagnostics)) {
      get().editDraft(text)
      get().setEditorOpen(true)
      return false
    }
    if (selectHasLocalEdits(get())) {
      set({ pendingOpenText: text })
      return false
    }
    set(openedState(text, loaded))
    return true
  },
  confirmOpen: () => {
    const { pendingOpenText } = get()
    if (pendingOpenText !== null) set(openedState(pendingOpenText))
  },
  cancelOpen: () => set({ pendingOpenText: null }),
})
