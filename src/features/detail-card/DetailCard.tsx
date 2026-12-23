import { useMemo, useRef } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { comparedDetails, entityDetails } from '@/domain'
import { cn } from '@/lib/utils'
import { selectCanEditDocument, useAppStore } from '@/store'
import { ComparedCardView } from './ComparedCardView'
import { DetailCardEditor } from './DetailCardEditor'
import { DetailCardView } from './DetailCardView'
import { useDraggableCard } from './useDraggableCard'

/** The floating card with the last hovered entity's details; draggable via its header. */
export function DetailCard() {
  const hoveredId = useAppStore((s) => s.hoveredId)
  const visible = useAppStore((s) => s.card.visible)
  const cardEdit = useAppStore((s) => s.cardEdit)
  const document = useAppStore((s) => s.document)
  const graph = useAppStore((s) => s.graph)
  const comparison = useAppStore((s) => s.comparison)
  const readOnly = useAppStore((s) => s.isComparisonFile)
  const canEdit = useAppStore(selectCanEditDocument)
  const fileExtensions = useAppStore(useShallow((s) => s.settings.fileExtensions))
  const colourRules = useAppStore((s) => s.settings.colourRules)
  const startEditEntity = useAppStore((s) => s.startEditEntity)

  const cardRef = useRef<HTMLElement | null>(null)
  const { dragging, style, headerProps } = useDraggableCard(cardRef)

  const details = useMemo(
    () =>
      hoveredId === null || comparison !== null
        ? null
        : entityDetails(document, graph, hoveredId, fileExtensions),
    [comparison, document, graph, hoveredId, fileExtensions],
  )
  const compared = useMemo(
    () =>
      hoveredId === null || comparison === null
        ? null
        : comparedDetails(comparison, hoveredId, fileExtensions),
    [comparison, hoveredId, fileExtensions],
  )

  if (!visible || (cardEdit === null && !details && !compared)) return null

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
      ) : compared ? (
        <ComparedCardView
          details={compared}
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
            dragging={dragging}
            headerProps={headerProps}
            onEdit={() => startEditEntity(details.name)}
          />
        )
      )}
    </aside>
  )
}
