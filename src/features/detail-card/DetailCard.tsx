import { useMemo, useRef } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { entityDetails, latestVersionOf } from '@/domain'
import { cn } from '@/lib/utils'
import { selectCanEditDocument, useAppStore } from '@/store'
import { DetailCardEditor } from './DetailCardEditor'
import { DetailCardView } from './DetailCardView'
import { useDraggableCard } from './useDraggableCard'

/** The floating card with the last hovered entity's details; draggable via its header. */
export function DetailCard() {
  const hoveredId = useAppStore((s) => s.hoveredId)
  const { locked, visible } = useAppStore((s) => s.card)
  const cardEdit = useAppStore((s) => s.cardEdit)
  const document = useAppStore((s) => s.document)
  const graph = useAppStore((s) => s.graph)
  const comparison = useAppStore((s) => s.comparison)
  const readOnly = useAppStore((s) => s.isComparisonFile)
  const canEdit = useAppStore(selectCanEditDocument)
  const fileExtensions = useAppStore(useShallow((s) => s.settings.fileExtensions))
  const colourRules = useAppStore((s) => s.settings.colourRules)
  const setCardLocked = useAppStore((s) => s.setCardLocked)
  const startEditEntity = useAppStore((s) => s.startEditEntity)
  const closeCard = useAppStore((s) => s.closeCard)

  const cardRef = useRef<HTMLElement | null>(null)
  const { dragging, style, headerProps } = useDraggableCard(cardRef)

  const details = useMemo(() => {
    if (hoveredId === null) return null
    // A Comparison draws only part of its versions, and removed entities are only in "before".
    const version = comparison ? latestVersionOf(comparison, hoveredId) : { document, graph }
    return entityDetails(version.document, version.graph, hoveredId, fileExtensions)
  }, [comparison, document, graph, hoveredId, fileExtensions])

  if (!visible || (cardEdit === null && !details)) return null

  const editKey =
    cardEdit === null ? null : cardEdit.mode === 'create' ? '__create__' : `edit:${cardEdit.name}`

  return (
    <aside
      ref={cardRef}
      style={style}
      aria-label="Entity details"
      className={cn(
        'fixed z-20 flex w-88 flex-col overflow-hidden rounded-2xl border bg-background/95 text-sm shadow-xl backdrop-blur-md select-text',
        dragging && 'ring-2 ring-ring/40 select-none',
      )}
    >
      {cardEdit !== null ? (
        <DetailCardEditor
          key={editKey}
          cardEdit={cardEdit}
          document={document}
          graph={graph}
          details={details}
          fileExtensions={fileExtensions}
          colourRules={colourRules}
          dragging={dragging}
          headerProps={headerProps}
        />
      ) : (
        details && (
          <DetailCardView
            details={details}
            fileExtensions={fileExtensions}
            colourRules={colourRules}
            readOnly={readOnly}
            canEdit={canEdit}
            locked={locked}
            dragging={dragging}
            headerProps={headerProps}
            onEdit={() => startEditEntity(details.name)}
            onToggleLocked={() => setCardLocked(!locked)}
            onClose={closeCard}
          />
        )
      )}
    </aside>
  )
}
