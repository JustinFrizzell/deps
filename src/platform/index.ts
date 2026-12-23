// Platform: browser integration that the domain core must not touch: localStorage (through the
// storage wrapper), reading the injected document and opened files, downloading files, copying
// the viewer itself and content hashing.
import { readCopyId } from './copyId'
import { createLocalEdits } from './localEdits'
import { storage } from './storage'

export { readDocumentFile } from './documentFile'
export { unescapeDocumentText } from './documentText'
export { downloadFile, downloadFilename } from './download'
export { readInjectedComparison, readInjectedDocument } from './injectedDocument'
export { MAX_LOCAL_EDITS, type LocalEdits } from './localEdits'
export { storage, type AppStorage } from './storage'
export {
  loadThemePreference,
  onSystemThemeChange,
  saveThemePreference,
  systemTheme,
  type Theme,
  type ThemePreference,
} from './themePreference'
export { capturePage, viewerCopy } from './viewerCopy'

/** This browser's Local edits, kept per Original document and downloaded copy. */
export const localEdits = createLocalEdits(storage, readCopyId())
