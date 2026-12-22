import { unescapeDocumentText } from './documentText'

// Matched with a regex so the bundle never contains the placeholder text itself: data owners
// replace its first occurrence in the file (see README).
const PLACEHOLDER = /^\/\*DEPS_DATA\*\/$/

/**
 * The Document injected into this file (or into `page`, another file's parsed HTML), or null if
 * the placeholder is untouched.
 */
export function readInjectedDocument(page: Document = document): string | null {
  const text = page.getElementById('deps-document')?.textContent?.trim() ?? ''
  if (text === '' || PLACEHOLDER.test(text)) return null
  return unescapeDocumentText(text)
}
