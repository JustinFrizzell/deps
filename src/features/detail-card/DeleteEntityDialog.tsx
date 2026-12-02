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

interface DeleteEntityDialogProps {
  entityName: string | null
  dependentCount: number
  onOpenChange: (open: boolean) => void
  onConfirm: (name: string) => void
}

export function DeleteEntityDialog({
  entityName,
  dependentCount,
  onOpenChange,
  onConfirm,
}: DeleteEntityDialogProps) {
  return (
    <AlertDialog open={entityName !== null} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <AlertTriangle aria-hidden className="size-4 text-destructive" />
            Delete entity?
          </AlertDialogTitle>
          <AlertDialogDescription>
            This will permanently remove{' '}
            <span className="font-mono font-medium text-foreground">{entityName}</span> from the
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
              if (entityName) onConfirm(entityName)
            }}
          >
            Delete entity
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
