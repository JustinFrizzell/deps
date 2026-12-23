// The domain core: pure TypeScript, no React, DOM or Cytoscape (ADR 0002, enforced by ESLint).
export { loadDocument, MAX_DIAGNOSTICS } from './loadDocument'
export { colourFor } from './colourFor'
export { hasErrors } from './hasErrors'
export { DEFAULT_DOCUMENT_TEXT } from './defaultDocument'
export { DEFAULT_FILE_EXTENSIONS, displayName, type NameParts } from './displayName'
export { trace, type TraceMode, type TraceResult } from './trace'
export { drawsSame, entityNames, subgraph, visibleGraph } from './subgraph'
export { highlightFor, type Highlight, type HighlightInput } from './highlight'
export {
  compare,
  structureOnly,
  type Change,
  type ChangedEntity,
  type ComparedVersion,
  type Comparison,
  type PropertyChange,
} from './comparison'
export {
  comparedDetails,
  type ComparedDetails,
  type ComparedValue,
  type MarkedName,
} from './comparedDetails'
export { affectedGroups, condensedGraph } from './condensedGraph'
export { groupDetails, type GroupDetails } from './groupDetails'
export { entityDetails, type EntityDetails } from './entityDetails'
export {
  createEntityDraft,
  createNewEntityDraft,
  deleteEntityText,
  eligibleDependencies,
  isEntityDraftDirty,
  patchEntityText,
  updateDraftDisplayName,
  updateDraftFullName,
  validateEntityDraft,
  type EntityDraft,
  type EntityDraftValidation,
} from './entityEdits'
export { listEntitiesByDisplayName, matchEntities } from './search'
export type * from './types'
export {
  DEFAULT_SETTINGS,
  nextPaletteColour,
  PALETTE_COLOURS,
  patchSettingsText,
  resolveSettings,
  settingsOverrides,
  type ColourRule,
  type KnownSettings,
  type PaletteColour,
  type ResolvedSettings,
  type Settings,
  type SettingsWarning,
} from './settings'
