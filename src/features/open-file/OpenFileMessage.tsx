import { TriangleAlert, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/store'

/** Says why the last file couldn't be opened, until dismissed or another file is opened. */
export function OpenFileMessage() {
  const message = useAppStore((s) => s.openMessage)
  const setOpenMessage = useAppStore((s) => s.setOpenMessage)
  if (message === null) return null
  return (
    <div
      role="alert"
      className="pointer-events-auto flex items-start gap-2 rounded-lg border bg-background/95 p-3 text-sm shadow-lg backdrop-blur-md"
    >
      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
      <p className="min-w-0 wrap-anywhere">{message}</p>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label="Dismiss"
        onClick={() => setOpenMessage(null)}
      >
        <X aria-hidden />
      </Button>
    </div>
  )
}
