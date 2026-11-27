import type { StateCreator } from 'zustand'
import {
  DEFAULT_DOCUMENT_TEXT,
  hasErrors,
  loadDocument,
  patchSettingsText,
  type Diagnostic,
  type Document,
  type Graph,
  type Settings,
} from '@/domain'
import { localEdits, readInjectedDocument } from '@/platform'
import type { AppState } from './index'

export interface DocumentSlice {
  /** The injected document, or the default document if nothing was injected. */
  originalText: string
  /** The text last applied to the graph. */
  appliedText: string
  document: Document | null
  graph: Graph
  /** The applied document's effective Settings. */
  settings: Settings
  diagnostics: Diagnostic[]
  omittedDiagnostics: number
  /** The editor's text. Edits have no effect on the graph until applied. */
  draftText: string
  draftDiagnostics: Diagnostic[]
  /** How many draft diagnostics there were beyond those listed. */
  draftOmittedDiagnostics: number
  editDraft(text: string): void
  /** Applies the draft unless it has Validation errors. Returns whether it was applied. */
  applyDraft(): boolean
  /** Discards unapplied edits, resetting the draft to the applied text. */
  discardDraft(): void
  /**
   * Applies changed Settings live, writing them into the applied text (and so the editor) as
   * overrides only. The graph object is kept, so the view restyles or re-lays out but doesn't rebuild.
   */
  updateSettings(changes: Partial<Settings>): void
  /** Discards the Local edits, returning to the Original document. */
  resetToOriginal(): void
}

/** The applied text and everything derived from it, with the draft reset to match. */
function appliedState(text: string) {
  const { document, graph, settings, diagnostics, omittedDiagnostics } = loadDocument(text)
  return {
    appliedText: text,
    document,
    graph,
    settings,
    diagnostics,
    omittedDiagnostics,
    draftText: text,
    draftDiagnostics: diagnostics,
    draftOmittedDiagnostics: omittedDiagnostics,
  }
}

/** Load order: Local edits for the Original document, then the injected document, then the default. */
function initialState() {
  const originalText = readInjectedDocument() ?? DEFAULT_DOCUMENT_TEXT
  const editedText = localEdits.load(originalText)
  if (editedText !== null) {
    const edited = appliedState(editedText)
    if (!hasErrors(edited.diagnostics)) return { originalText, ...edited }
  }
  return { originalText, ...appliedState(originalText) }
}

export const createDocumentSlice: StateCreator<AppState, [], [], DocumentSlice> = (set, get) => ({
  ...initialState(),
  editDraft: (text) => {
    const { diagnostics, omittedDiagnostics } = loadDocument(text)
    set({
      draftText: text,
      draftDiagnostics: diagnostics,
      draftOmittedDiagnostics: omittedDiagnostics,
    })
  },
  applyDraft: () => {
    const text = get().draftText
    const result = loadDocument(text)
    if (hasErrors(result.diagnostics)) return false
    set({
      appliedText: text,
      document: result.document,
      graph: result.graph,
      settings: result.settings,
      diagnostics: result.diagnostics,
      omittedDiagnostics: result.omittedDiagnostics,
      draftDiagnostics: result.diagnostics,
      draftOmittedDiagnostics: result.omittedDiagnostics,
    })
    return true
  },
  discardDraft: () => {
    const { appliedText, diagnostics, omittedDiagnostics } = get()
    set({
      draftText: appliedText,
      draftDiagnostics: diagnostics,
      draftOmittedDiagnostics: omittedDiagnostics,
    })
  },
  updateSettings: (changes) => {
    const text = patchSettingsText(get().appliedText, changes)
    const { document, settings, diagnostics, omittedDiagnostics } = loadDocument(text)
    set({
      appliedText: text,
      document,
      settings,
      diagnostics,
      omittedDiagnostics,
      draftText: text,
      draftDiagnostics: diagnostics,
      draftOmittedDiagnostics: omittedDiagnostics,
    })
  },
  resetToOriginal: () => {
    const state = appliedState(get().originalText)
    set({ ...state, editorOpen: hasErrors(state.diagnostics) })
  },
})

/** Whether the applied text differs from the Original document. */
export const selectHasLocalEdits = (state: DocumentSlice) =>
  state.appliedText !== state.originalText
