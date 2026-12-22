import { useGraphController } from '@/graph'
import { readDocumentFile } from '@/platform'
import { useAppStore } from '@/store'
import { refuseDuringEdit } from './refuseDuringEdit'

const PROBLEMS = {
  'unsupported-type': (name: string) => `“${name}” isn't a JSON or HTML file.`,
  unreadable: (name: string) => `“${name}” couldn't be read.`,
  'no-document': (name: string) => `“${name}” has no injected Document to open.`,
}

/**
 * Returns a function that opens a file, however the user chose it. If the file can't be used, a
 * message says why and nothing else changes.
 */
export function useOpenFile(): (file: File) => Promise<void> {
  const openDocument = useAppStore((s) => s.openDocument)
  const setOpenMessage = useAppStore((s) => s.setOpenMessage)
  const graph = useGraphController()
  return async (file) => {
    setOpenMessage(null)
    const result = await readDocumentFile(file)
    if ('problem' in result) {
      setOpenMessage(PROBLEMS[result.problem](file.name))
      return
    }
    // Checked again here, because an edit can be started while a slow file is read.
    if (refuseDuringEdit()) return
    // Redrawing fits the graph, but opening the graph already shown doesn't redraw it.
    if (openDocument(result.text)) graph.fit()
  }
}
