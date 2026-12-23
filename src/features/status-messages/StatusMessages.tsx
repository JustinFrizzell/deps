import { TriangleAlert, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { selectHasLocalEdits, useAppStore } from '@/store'

/**
 * Dismissible messages above the Local edits status: the storage warnings and why a file couldn't be
 * opened.
 *
 * Their live region is always present, so they are announced even when a dialog hides the
 * rest of the page. It is in the body, to show above any open dialog and its overlay.
 */
export function StatusMessages() {
  const hasLocalEdits = useAppStore(selectHasLocalEdits)
  return createPortal(
    <div
      aria-live="assertive"
      // Or a dialog would take dismissing a message for a click outside it, and close.
      onPointerDown={(event) => event.stopPropagation()}
      className={cn(
        'pointer-events-none fixed left-4 z-60 flex max-w-sm flex-col items-start gap-2',
        hasLocalEdits ? 'bottom-14.5' : 'bottom-4',
      )}
    >
      <StorageWarning />
      <SaveWarning />
      <OpenFileMessage />
    </div>,
    document.body,
  )
}

function StorageWarning() {
  const storageAvailable = useAppStore((s) => s.storageAvailable)
  const readOnly = useAppStore((s) => s.isComparisonFile)
  const [dismissed, setDismissed] = useState(false)
  if (storageAvailable || readOnly || dismissed) return null
  return (
    <WarningMessage onDismiss={() => setDismissed(true)}>
      This browser blocks storage, so your edits won't be saved. They'll be lost when you close or
      reload the page.
    </WarningMessage>
  )
}

function SaveWarning() {
  const saveWarning = useAppStore((s) => s.saveWarning)
  const dismiss = useAppStore((s) => s.dismissSaveWarning)
  if (!saveWarning) return null
  return (
    <WarningMessage onDismiss={dismiss}>
      Your latest edits couldn't be saved in this browser. Download a copy to keep them.
    </WarningMessage>
  )
}

/** Says why the last file couldn't be opened, until dismissed or another file is opened. */
function OpenFileMessage() {
  const message = useAppStore((s) => s.openMessage)
  const setOpenMessage = useAppStore((s) => s.setOpenMessage)
  if (message === null) return null
  return <WarningMessage onDismiss={() => setOpenMessage(null)}>{message}</WarningMessage>
}

function WarningMessage({ onDismiss, children }: { onDismiss: () => void; children: ReactNode }) {
  return (
    <div
      role="alert"
      className="pointer-events-auto flex items-start gap-2 rounded-lg border bg-background/95 p-3 text-sm shadow-lg backdrop-blur-md"
    >
      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
      <p className="min-w-0 wrap-anywhere">{children}</p>
      <Button variant="ghost" size="icon-xs" aria-label="Dismiss" onClick={onDismiss}>
        <X aria-hidden />
      </Button>
    </div>
  )
}
