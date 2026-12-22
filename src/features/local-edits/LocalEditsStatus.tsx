import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { selectHasLocalEdits, useAppStore } from '@/store'

/** Bottom-left status shown while there are Local edits, with the way back to the original. */
export function LocalEditsStatus() {
  const hasLocalEdits = useAppStore(selectHasLocalEdits)
  const resetToOriginal = useAppStore((s) => s.resetToOriginal)
  if (!hasLocalEdits) return null
  return (
    <section
      aria-label="Local edits"
      className="absolute bottom-4 left-4 flex items-center gap-1 rounded-full border bg-background/85 py-1 pr-1 pl-3 text-xs text-muted-foreground shadow-lg backdrop-blur-md"
    >
      <span>Local edits</span>
      <span aria-hidden>·</span>
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="ghost" size="xs" className="rounded-full">
            Reset to original
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reset to original?</AlertDialogTitle>
            <AlertDialogDescription>
              This discards your Local edits and restores the original document. You can't undo
              this.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction variant="destructive" onClick={resetToOriginal}>
              Reset
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
