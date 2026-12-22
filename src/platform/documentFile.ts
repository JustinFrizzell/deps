import { readInjectedDocument } from './injectedDocument'

/** The file's Document text, or why there isn't any. The text isn't validated. */
export type DocumentFileResult =
  { text: string } | { problem: 'unsupported-type' | 'unreadable' | 'no-document' }

/** Reads the Document in a JSON file, or the one injected into a viewer HTML file. */
export async function readDocumentFile(file: File): Promise<DocumentFileResult> {
  const extension = /\.(json|html?)$/i.exec(file.name)?.[1]?.toLowerCase()
  if (extension === undefined) return { problem: 'unsupported-type' }
  let contents: string
  try {
    contents = await file.text()
  } catch {
    return { problem: 'unreadable' }
  }
  if (extension === 'json') return { text: contents }
  // A document from DOMParser is inert: its scripts don't run and it loads nothing.
  const text = readInjectedDocument(new DOMParser().parseFromString(contents, 'text/html'))
  return text === null ? { problem: 'no-document' } : { text }
}
