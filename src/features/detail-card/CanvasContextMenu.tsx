import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from '@/components/ui/context-menu'
import { selectCanEditDocument, useAppStore } from '@/store'

interface CanvasContextMenuProps {
  children: (onContextTarget: (entityId: string | null) => void) => ReactNode
}

/**
 * Right-click menu over the graph canvas: Add entity on empty canvas, Edit/Delete on a node.
 * Kept in the feature layer so the Cytoscape adapter (src/graph) stays free of feature UI.
 */
export function CanvasContextMenu({ children }: CanvasContextMenuProps) {
  const triggerRef = useRef<HTMLDivElement>(null)
  const [contextNodeId, setContextNodeId] = useState<string | null>(null)
  const canEdit = useAppStore(selectCanEditDocument)
  const startEditEntity = useAppStore((s) => s.startEditEntity)
  const startCreateEntity = useAppStore((s) => s.startCreateEntity)
  const requestDeleteEntity = useAppStore((s) => s.requestDeleteEntity)

  return (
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
          {children(setContextNodeId)}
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
              onSelect={() => requestDeleteEntity(contextNodeId)}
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
  )
}
