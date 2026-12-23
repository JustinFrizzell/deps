import type { StateCreator } from 'zustand'
import {
  DEFAULT_DOCUMENT_TEXT,
  deleteEntityText,
  hasErrors,
  loadDocument,
  patchEntityText,
  patchSettingsText,
  type Diagnostic,
  type Document,
  type EntityDraft,
  type Graph,
  type Settings,
} from '@/domain'
import { localEdits, readInjectedDocument } from '@/platform'
import { comparisonGraph, injectedComparison, type ComparisonSlice } from './comparisonSlice'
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
   * Does nothing while the applied document has Validation errors.
   */
  updateSettings(changes: Partial<Settings>): void
  /**
   * Applies an entity create/update/rename from the detail card into the applied JSON text,
   * preserving Focus (adding newly created entities or updating renamed ones).
   */
  saveEntity(draft: EntityDraft): boolean
  /**
   * Deletes an entity and strips all references to it from other entities' dependencies in the
   * applied JSON text.
   */
  deleteEntity(name: string): boolean
  /** Whether to warn that the latest edits couldn't be saved. Set again by each failed save. */
  saveWarning: boolean
  dismissSaveWarning(): void
  /** Discards the Local edits, returning to the Original document. */
  resetToOriginal(): void
}

/** The applied text and everything derived from it, with the draft reset to match. */
export function appliedState(text: string, loaded = loadDocument(text)) {
  const { document, graph, settings, diagnostics, omittedDiagnostics } = loaded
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

/**
 * A Comparison file always opens as injected. Otherwise, the load order is: Local edits for the Original document, then the injected document,
 * then the default.
 */
function initialState() {
  if (injectedComparison !== null) {
    const { afterText, after } = injectedComparison
    return {
      originalText: afterText,
      ...appliedState(afterText, after),
      graph: comparisonGraph({
        ...injectedComparison,
        fullGraph: false,
        expandedGroups: new Set(),
      }),
    }
  }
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
    const loaded = loadDocument(text)
    if (hasErrors(loaded.diagnostics)) return false
    set({ ...appliedState(text, loaded), cardEdit: null, deleteTarget: null })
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
    const { appliedText, diagnostics, graph } = get()
    // Patching text with errors would save it as Local edits; the Settings panel is disabled then.
    if (hasErrors(diagnostics)) return
    set({ ...appliedState(patchSettingsText(appliedText, changes)), graph })
  },
  saveEntity: (draft) => {
    const { appliedText, document, diagnostics, focusedIds, selectedId } = get()
    if (!document || hasErrors(diagnostics)) return false
    const nextText = patchEntityText(appliedText, document, draft)
    const loaded = loadDocument(nextText)
    if (hasErrors(loaded.diagnostics)) return false

    const isCreate = draft.originalName === null
    const renamed = draft.originalName !== null && draft.originalName !== draft.fullName

    let nextFocusedIds = focusedIds
    if (focusedIds !== null) {
      if (isCreate) {
        nextFocusedIds = focusedIds.includes(draft.fullName)
          ? [...focusedIds]
          : [...focusedIds, draft.fullName]
      } else if (renamed) {
        nextFocusedIds = focusedIds.map((id) => (id === draft.originalName ? draft.fullName : id))
      } else {
        // Fresh array reference signals the store subscriber to preserve Focus across this update.
        nextFocusedIds = [...focusedIds]
      }
    }

    const nextSelectedId =
      renamed && selectedId === draft.originalName ? draft.fullName : selectedId

    set({
      ...appliedState(nextText, loaded),
      focusedIds: nextFocusedIds,
      selectedId: nextSelectedId,
      hoveredId: draft.fullName,
      cardEdit: null,
    })
    return true
  },
  deleteEntity: (name) => {
    const { appliedText, document, diagnostics, focusedIds, selectedId, hoveredId, cardEdit } =
      get()
    if (!document || hasErrors(diagnostics)) return false
    const nextText = deleteEntityText(appliedText, document, name)
    const loaded = loadDocument(nextText)
    if (hasErrors(loaded.diagnostics)) return false

    let nextFocusedIds: readonly string[] | null = focusedIds
    if (focusedIds !== null) {
      const remaining = focusedIds.filter((id) => id !== name)
      nextFocusedIds = remaining.length > 0 ? remaining : null
    }

    const closingCard = hoveredId === name || (cardEdit?.mode === 'edit' && cardEdit.name === name)

    set({
      ...appliedState(nextText, loaded),
      focusedIds: nextFocusedIds,
      deleteTarget: null,
      ...(selectedId === name ? { selectedId: null, traceMode: null } : {}),
      ...(closingCard
        ? { hoveredId: null, card: { locked: false, visible: false }, cardEdit: null }
        : {}),
    })
    return true
  },
  saveWarning: false,
  dismissSaveWarning: () => set({ saveWarning: false }),
  resetToOriginal: () =>
    set({ ...appliedState(get().originalText), cardEdit: null, deleteTarget: null }),
})

/** Whether the applied text differs from the Original document. */
export const selectHasLocalEdits = (state: DocumentSlice) =>
  state.appliedText !== state.originalText

/**
 * Whether the applied document is valid and ready for structured entity edits. Never in a
 * Comparison file.
 */
export const selectCanEditDocument = (state: DocumentSlice & ComparisonSlice) =>
  !state.isComparisonFile && state.document !== null && !hasErrors(state.diagnostics)
