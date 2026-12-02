import { AlertTriangle } from 'lucide-react'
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

/** Single app-level confirmation dialog for deleting an entity (from DetailCard or context menu). */
export function DeleteEntityDialog() {
  const deleteTarget = useAppStore((s) => s.deleteTarget)
  const graph = useAppStore((s) => s.graph)
  const clearDeleteEntity = useAppStore((s) => s.clearDeleteEntity)
  const deleteEntity = useAppStore((s) => s.deleteEntity)

  const dependentCount =
    deleteTarget !== null ? graph.dependencies.filter((d) => d.upstream === deleteTarget).length : 0

  return (
    <AlertDialog
      open={deleteTarget !== null}
      onOpenChange={(open) => {
        if (!open) clearDeleteEntity()
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <AlertTriangle aria-hidden className="size-4 text-destructive" />
            Delete entity?
          </AlertDialogTitle>
          <AlertDialogDescription>
            This will permanently remove{' '}
            <span className="font-mono font-medium text-foreground">{deleteTarget}</span> from the
            document
            {dependentCount > 0 ? (
              <>
                {' '}
                and strip references to it from{' '}
                <strong className="text-foreground">
                  {dependentCount} dependent {dependentCount === 1 ? 'entity' : 'entities'}
                </strong>
                .
              </>
            ) : (
              '.'
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              if (deleteTarget) deleteEntity(deleteTarget)
            }}
          >
            Delete entity
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
