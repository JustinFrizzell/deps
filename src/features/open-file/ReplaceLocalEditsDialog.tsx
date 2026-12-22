import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { useAppStore } from '@/store'
import { useOpenDocument } from './useOpenDocument'

/** Asks before an opened file replaces the Local edits. */
export function ReplaceLocalEditsDialog() {
  const open = useAppStore((s) => s.pendingOpenText !== null)
  const cancelOpen = useAppStore((s) => s.cancelOpen)
  const { confirmOpen } = useOpenDocument()

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) cancelOpen()
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Replace your Local edits?</AlertDialogTitle>
          <AlertDialogDescription>
            Opening this file discards your Local edits. You can't undo this.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={confirmOpen}>
            Replace
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
