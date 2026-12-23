import { unescapeDocumentText } from './documentText'

// Matched with regexes so the bundle never contains a placeholder's text itself: data owners
// replace the first occurrence of each in the file (see README).
const PLACEHOLDER = /^\/\*DEPS_DATA\*\/$/
const BEFORE_PLACEHOLDER = /^\/\*DEPS_BEFORE_DATA\*\/$/

/** The Document text in a script block, or null if the block is missing, empty or untouched. */
function readBlock(page: Document, id: string, placeholder: RegExp): string | null {
  const text = page.getElementById(id)?.textContent?.trim() ?? ''
  if (text === '' || placeholder.test(text)) return null
  return unescapeDocumentText(text)
}

/**
 * The Document injected into this file (or into `page`, another file's parsed HTML), or null if
 * the placeholder is untouched.
 */
export function readInjectedDocument(page: Document = document): string | null {
  return readBlock(page, 'deps-document', PLACEHOLDER)
}

/**
 * Both Documents of a Comparison (ADR 0003), or null unless this file has a "before" one. The "after"
 * one is the injected Document, or null if a pipeline left it out.
 */
export function readInjectedComparison(): { before: string; after: string | null } | null {
  const before = readBlock(document, 'deps-before-document', BEFORE_PLACEHOLDER)
  return before === null ? null : { before, after: readInjectedDocument() }
}
