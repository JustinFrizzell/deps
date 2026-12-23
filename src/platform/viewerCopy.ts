import { assignCopyId } from './copyId'
import { escapeDocumentText } from './documentText'

let capturedPage: HTMLElement | null = null

/**
 * Keeps a copy of the page's own markup for `viewerCopy`: the CSP stops the viewer re-reading its
 * own file. Call once at startup, before anything changes the page.
 */
export function capturePage() {
  capturedPage = document.documentElement.cloneNode(true) as HTMLElement
}

/**
 * The HTML of a copy of this viewer with the Document text injected and an ID of its own. A copy of a
 * Comparison file keeps the "before" Document too.
 */
export function viewerCopy(text: string): string {
  const block = capturedPage?.querySelector('#deps-document')
  if (!capturedPage || !block) throw new Error('No captured page to inject the Document into')
  // Replaces whatever is in the block, so it doesn't matter whether this file was already injected.
  block.textContent = escapeDocumentText(text)
  assignCopyId(block)
  // No trailing newline: parsing would move it into the body, growing every further copy.
  return `<!doctype html>\n${capturedPage.outerHTML}`
}
