// The domain core: pure TypeScript, no React, DOM or Cytoscape (ADR 0002, enforced by ESLint).
export { loadDocument, MAX_DIAGNOSTICS } from './loadDocument'
export { colourFor } from './colourFor'
export { hasErrors } from './hasErrors'
export { DEFAULT_DOCUMENT_TEXT } from './defaultDocument'
export { DEFAULT_FILE_EXTENSIONS, displayName, type NameParts } from './displayName'
export { trace, type TraceMode, type TraceResult } from './trace'
export { entityDetails, type EntityDetails } from './entityDetails'
export { matchEntities } from './search'
export type * from './types'
export {
  DEFAULT_SETTINGS,
  NODE_SIZES,
  PALETTE_COLOURS,
  patchSettingsText,
  resolveSettings,
  settingsOverrides,
  type ColourRule,
  type KnownSettings,
  type NodeSize,
  type PaletteColour,
  type ResolvedSettings,
  type Settings,
  type SettingsWarning,
} from './settings'
