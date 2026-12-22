import { FolderOpen } from 'lucide-react'
import { useEffect, useEffectEvent, useState } from 'react'
import { createPortal } from 'react-dom'
import { useAppStore } from '@/store'
import { useOpenFile } from './useOpenFile'

const carriesFiles = (event: DragEvent) => event.dataTransfer?.types.includes('Files') ?? false

/**
 * Whether the user has something open that a new Document could discard. Several dialogs keep their
 * open state to themselves, so this looks for them on the page.
 */
const isEditing = () =>
  useAppStore.getState().cardEdit !== null ||
  document.querySelector(
    '[data-slot="dialog-content"][data-state="open"], [data-slot="alert-dialog-content"][data-state="open"]',
  ) !== null

/**
 * Makes the whole window a place to drop a file to open it, with a cue while a file is over it.
 * Drags without files are left alone.
 */
export function FileDropArea() {
  const [dragging, setDragging] = useState(false)
  const setOpenMessage = useAppStore((s) => s.setOpenMessage)
  const openFile = useOpenFile()

  const dropFiles = useEffectEvent((files: File[]) => {
    const [file] = files
    if (!file) return
    if (isEditing()) setOpenMessage('Finish or cancel your edit first.')
    else if (files.length > 1) setOpenMessage('Only one file can be opened at a time.')
    else void openFile(file)
  })

  useEffect(() => {
    const onDrag = (event: DragEvent) => {
      if (!carriesFiles(event)) return
      // Or the browser would navigate to the file, or the JSON editor insert its text.
      event.preventDefault()
      // Leaving the window, or cancelling the drag, leaves for no other element.
      const left = event.type === 'dragleave' && event.relatedTarget === null
      setDragging(event.type !== 'drop' && !left)
      if (event.type === 'drop') dropFiles([...event.dataTransfer!.files])
    }
    const types = ['dragenter', 'dragover', 'dragleave', 'drop'] as const
    // Captured, to act before whatever the file is dropped on.
    for (const type of types) window.addEventListener(type, onDrag, { capture: true })
    return () => {
      for (const type of types) window.removeEventListener(type, onDrag, { capture: true })
    }
  }, [])

  if (!dragging) return null
  // In the body, to show above any open dialog.
  return createPortal(
    <div className="pointer-events-none fixed inset-2 z-60 flex items-center justify-center rounded-2xl border-2 border-dashed border-ring bg-background/60">
      <p className="flex items-center gap-2 rounded-full border bg-popover px-4 py-2 text-sm font-medium text-popover-foreground shadow-lg">
        <FolderOpen aria-hidden className="size-4" />
        Drop a file to open it
      </p>
    </div>,
    document.body,
  )
}
