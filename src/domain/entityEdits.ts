import { applyEdits, modify, type FormattingOptions } from 'jsonc-parser'
import { displayName } from './displayName'
import { trace } from './trace'
import type { Document, Entity, Graph } from './types'

export interface EntityDraft {
  /** Original full name, or null when creating a brand-new entity. */
  originalName: string | null
  /** Whether the original entity was undocumented. */
  wasUndocumented: boolean
  /** Current full name (synced with display name). */
  fullName: string
  /** Current display-name input value (kept separately so typing stays smooth). */
  displayNameInput: string
  description: string
  dependsOn: string[]
  usedBy: string[]
}

export interface EntityDraftValidation {
  fullNameError: string | null
  displayNameError: string | null
  valid: boolean
}

function formattingOf(text: string): FormattingOptions {
  const indent = /^([ \t]+)\S/m.exec(text)?.[1]
  if (indent?.startsWith('\t')) return { insertSpaces: false, tabSize: 1, eol: '\n' }
  return { insertSpaces: true, tabSize: indent?.length ?? 2, eol: '\n' }
}

export function createEntityDraft(
  document: Document | null,
  graph: Graph,
  name: string,
  fileExtensions: readonly string[],
): EntityDraft {
  const entity = document?.entities.find((e) => e.name === name)
  const parts = displayName(name, fileExtensions)
  const dependsOn = graph.dependencies.filter((d) => d.downstream === name).map((d) => d.upstream)
  const usedBy = graph.dependencies.filter((d) => d.upstream === name).map((d) => d.downstream)
  return {
    originalName: name,
    wasUndocumented: !entity,
    fullName: name,
    displayNameInput: parts.displayName,
    description: entity?.description ?? '',
    dependsOn,
    usedBy,
  }
}

export function createNewEntityDraft(): EntityDraft {
  return {
    originalName: null,
    wasUndocumented: false,
    fullName: '',
    displayNameInput: '',
    description: '',
    dependsOn: [],
    usedBy: [],
  }
}

export function updateDraftDisplayName(
  draft: EntityDraft,
  nextDisplayName: string,
  fileExtensions: readonly string[],
): EntityDraft {
  const { namespace } = displayName(draft.fullName, fileExtensions)
  const fullName = namespace ? `${namespace}.${nextDisplayName}` : nextDisplayName
  return {
    ...draft,
    displayNameInput: nextDisplayName,
    fullName,
  }
}

export function updateDraftFullName(
  draft: EntityDraft,
  nextFullName: string,
  fileExtensions: readonly string[],
): EntityDraft {
  const parts = displayName(nextFullName, fileExtensions)
  return {
    ...draft,
    fullName: nextFullName,
    displayNameInput: parts.displayName,
  }
}

export function isEntityDraftDirty(
  draft: EntityDraft,
  document: Document | null,
  graph: Graph,
  fileExtensions: readonly string[],
): boolean {
  if (draft.originalName === null) {
    return (
      draft.fullName.length > 0 ||
      draft.description.length > 0 ||
      draft.dependsOn.length > 0 ||
      draft.usedBy.length > 0
    )
  }
  const initial = createEntityDraft(document, graph, draft.originalName, fileExtensions)
  return (
    draft.fullName !== initial.fullName ||
    draft.description !== initial.description ||
    draft.dependsOn.join('\0') !== initial.dependsOn.join('\0') ||
    draft.usedBy.join('\0') !== initial.usedBy.join('\0')
  )
}

export function validateEntityDraft(
  draft: EntityDraft,
  graph: Graph,
  fileExtensions: readonly string[],
): EntityDraftValidation {
  const { fullName, displayNameInput, originalName } = draft
  let fullNameError: string | null = null
  let displayNameError: string | null = null

  if (fullName.trim().length === 0) {
    fullNameError = 'Entity name cannot be empty.'
    displayNameError = 'Display name cannot be empty.'
  } else if (fullName !== fullName.trim()) {
    fullNameError = 'Name cannot have leading or trailing spaces.'
  } else if (displayNameInput.trim().length === 0) {
    displayNameError = 'Display name cannot be empty.'
    fullNameError = 'Entity name cannot end with a dot.'
  } else {
    const existingNames = new Set(graph.entities.map((e) => e.name))
    const renamed = originalName === null || fullName !== originalName
    if (renamed && existingNames.has(fullName)) {
      fullNameError = `An entity named "${fullName}" already exists.`
      const parts = displayName(fullName, fileExtensions)
      if (parts.displayName === displayNameInput) {
        displayNameError = 'Conflicts with an existing entity name.'
      }
    }
  }

  return {
    fullNameError,
    displayNameError,
    valid: fullNameError === null && displayNameError === null,
  }
}

/**
 * Returns existing entities eligible to be added as upstream ("dependsOn") or downstream
 * ("usedBy"), excluding self, already-linked entities, and any choice that would create a cycle.
 */
export function eligibleDependencies(
  graph: Graph,
  draft: EntityDraft,
  direction: 'dependsOn' | 'usedBy',
): string[] {
  const selfId = draft.originalName ?? '__new_entity__'
  const existing = new Set(direction === 'dependsOn' ? draft.dependsOn : draft.usedBy)

  const otherDeps = graph.dependencies.filter(
    (d) => d.downstream !== selfId && d.upstream !== selfId,
  )
  const draftDeps = [
    ...otherDeps,
    ...draft.dependsOn.map((upstream) => ({ upstream, downstream: selfId })),
    ...draft.usedBy.map((downstream) => ({ upstream: selfId, downstream })),
  ]
  const hasSelf = graph.entities.some((e) => e.name === selfId)
  const draftGraph: Graph = {
    entities: hasSelf ? graph.entities : [...graph.entities, { name: selfId }],
    dependencies: draftDeps,
  }

  const blockedByCycle =
    direction === 'dependsOn'
      ? trace(draftGraph, selfId, 'downstream').entities
      : trace(draftGraph, selfId, 'upstream').entities

  return graph.entities
    .map((e) => e.name)
    .filter((name) => name !== selfId && !existing.has(name) && !blockedByCycle.has(name))
}

function sameList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i])
}

/**
 * Patches an entity create/update/rename (and cascading dependency updates) into the document JSON
 * text via jsonc-parser edits, leaving untouched entities, extra properties, and formatting intact.
 */
export function patchEntityText(text: string, document: Document, draft: EntityDraft): string {
  const formattingOptions = formattingOf(text)
  const edit = (path: (string | number)[], value: unknown) => {
    text = applyEdits(text, modify(text, path, value, { formattingOptions }))
  }

  const oldName = draft.originalName
  const newName = draft.fullName
  const renamed = oldName !== null && oldName !== newName
  const trimmedDesc = draft.description.trim()
  const usedBySet = new Set(draft.usedBy)

  let foundTarget = false
  const documentedNames = new Set<string>()

  document.entities.forEach((entity, index) => {
    if (oldName !== null && entity.name === oldName) {
      foundTarget = true
      documentedNames.add(newName)
      if (renamed) edit(['entities', index, 'name'], newName)
      if (trimmedDesc) {
        if (entity.description !== trimmedDesc)
          edit(['entities', index, 'description'], trimmedDesc)
      } else if (entity.description !== undefined) {
        edit(['entities', index, 'description'], undefined)
      }
      if (!sameList(entity.dependencies, draft.dependsOn)) {
        edit(['entities', index, 'dependencies'], [...draft.dependsOn])
      }
      return
    }

    documentedNames.add(entity.name)
    let nextDeps = entity.dependencies.map((dep) => (renamed && dep === oldName ? newName : dep))
    const shouldDependOnTarget = usedBySet.has(entity.name)
    const currentlyDepends = nextDeps.includes(newName)

    if (shouldDependOnTarget && !currentlyDepends) {
      nextDeps = [...nextDeps, newName]
    } else if (!shouldDependOnTarget && currentlyDepends) {
      nextDeps = nextDeps.filter((d) => d !== newName)
    }

    const uniqueDeps = Array.from(new Set(nextDeps))
    if (!sameList(entity.dependencies, uniqueDeps)) {
      edit(['entities', index, 'dependencies'], uniqueDeps)
    }
  })

  if (!foundTarget) {
    const created: Entity = {
      name: newName,
      ...(trimmedDesc ? { description: trimmedDesc } : {}),
      dependencies: [...draft.dependsOn],
    }
    edit(['entities', -1], created)
    documentedNames.add(newName)
  }

  // Promote any undocumented "Used by" target so the downstream edge is persisted.
  for (const downstreamName of draft.usedBy) {
    if (!documentedNames.has(downstreamName)) {
      edit(['entities', -1], { name: downstreamName, dependencies: [newName] })
      documentedNames.add(downstreamName)
    }
  }

  return text
}

/**
 * Deletes an entity from the document JSON text and strips all references to it from other
 * entities' `dependencies` arrays, preserving formatting and unrelated keys.
 */
export function deleteEntityText(text: string, document: Document, targetName: string): string {
  const formattingOptions = formattingOf(text)
  const edit = (path: (string | number)[], value: unknown) => {
    text = applyEdits(text, modify(text, path, value, { formattingOptions }))
  }

  // Update dependencies on all remaining entities first (while indices are unchanged).
  document.entities.forEach((entity, index) => {
    if (entity.name === targetName) return
    if (!entity.dependencies.includes(targetName)) return
    edit(
      ['entities', index, 'dependencies'],
      entity.dependencies.filter((dep) => dep !== targetName),
    )
  })

  // Remove the entity itself if it is documented.
  const targetIndex = document.entities.findIndex((e) => e.name === targetName)
  if (targetIndex !== -1) {
    edit(['entities', targetIndex], undefined)
  }

  return text
}
