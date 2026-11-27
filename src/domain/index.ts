// The domain core: pure TypeScript, no React, DOM or Cytoscape (ADR 0002, enforced by ESLint).
export { loadDocument, MAX_DIAGNOSTICS } from './loadDocument'
export { hasErrors } from './hasErrors'
export { DEFAULT_DOCUMENT_TEXT } from './defaultDocument'
export { DEFAULT_FILE_EXTENSIONS, displayName, type NameParts } from './displayName'
export type * from './types'
