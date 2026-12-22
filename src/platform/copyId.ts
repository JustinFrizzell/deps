// On the block the Document is injected into. Only downloaded copies have it.
const ATTRIBUTE = 'data-copy-id'

/** This file's ID if it is a downloaded copy, or null for a release or a file made by a pipeline. */
export function readCopyId(): string | null {
  return document.getElementById('deps-document')?.getAttribute(ATTRIBUTE) || null
}

/** Marks a copy's block with a new ID, replacing that of the copy it was made from. */
export function assignCopyId(block: Element) {
  // Not crypto.randomUUID, which file:// pages may lack: it needs a secure context.
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  const id = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  block.setAttribute(ATTRIBUTE, id)
}
