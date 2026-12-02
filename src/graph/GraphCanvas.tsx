import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useRef, useState } from 'react'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'
import { hasErrors } from '@/domain'
import { DeleteEntityDialog } from '@/features/detail-card'
import { useAppStore } from '@/store'
import { useCytoscape } from './useCytoscape'

export function GraphCanvas() {
  const triggerRef = useRef<HTMLDivElement>(null)
  const container = useRef<HTMLDivElement>(null)
  const [contextNodeId, setContextNodeId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)
  const { largeLayoutPending } = useCytoscape(container, setContextNodeId)

  const document = useAppStore((s) => s.document)
  const diagnostics = useAppStore((s) => s.diagnostics)
  const graph = useAppStore((s) => s.graph)
  const startEditEntity = useAppStore((s) => s.startEditEntity)
  const startCreateEntity = useAppStore((s) => s.startCreateEntity)
  const deleteEntity = useAppStore((s) => s.deleteEntity)

  const canEdit = document !== null && !hasErrors(diagnostics)
  const deleteDependentCount =
    deleteTarget !== null ? graph.dependencies.filter((d) => d.upstream === deleteTarget).length : 0

  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <div
            ref={triggerRef}
            className="absolute inset-0 h-full w-full"
            onContextMenu={(event) => {
              // Cytoscape calls preventDefault() on its inner canvas, which causes Radix
              // ContextMenuTrigger to ignore the event. Re-dispatch on the wrapper so Radix opens.
              if (event.defaultPrevented && event.target !== triggerRef.current) {
                triggerRef.current?.dispatchEvent(
                  new MouseEvent('contextmenu', {
                    bubbles: true,
                    cancelable: true,
                    clientX: event.clientX,
                    clientY: event.clientY,
                  }),
                )
              }
            }}
          >
            <div
              ref={container}
              className="absolute inset-0 h-full w-full [background-image:radial-gradient(var(--color-border)_1px,transparent_1px)] [background-size:22px_22px]"
            />
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent className="w-44">
          {contextNodeId !== null ? (
            <>
              <ContextMenuItem disabled={!canEdit} onSelect={() => startEditEntity(contextNodeId)}>
                <Pencil aria-hidden className="size-3.5" />
                Edit entity
              </ContextMenuItem>
              <ContextMenuSeparator />
              <ContextMenuItem
                variant="destructive"
                disabled={!canEdit}
                onSelect={() => setDeleteTarget(contextNodeId)}
              >
                <Trash2 aria-hidden className="size-3.5" />
                Delete entity
              </ContextMenuItem>
            </>
          ) : (
            <ContextMenuItem disabled={!canEdit} onSelect={startCreateEntity}>
              <Plus aria-hidden className="size-3.5" />
              Add entity
            </ContextMenuItem>
          )}
        </ContextMenuContent>
      </ContextMenu>

      {largeLayoutPending && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div
            role="status"
            className="flex items-center gap-2 rounded-full border bg-background/90 px-4 py-2 text-sm text-muted-foreground shadow-sm"
          >
            <span className="size-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
            Laying out…
          </div>
        </div>
      )}

      <DeleteEntityDialog
        entityName={deleteTarget}
        dependentCount={deleteDependentCount}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        onConfirm={(name) => {
          setDeleteTarget(null)
          deleteEntity(name)
        }}
      />
    </>
  )
}
