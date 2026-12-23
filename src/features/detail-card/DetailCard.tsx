import { useMemo, useRef } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { comparedDetails, entityDetails, groupDetails } from '@/domain'
import { cn } from '@/lib/utils'
import { selectCanEditDocument, selectShownComparison, useAppStore } from '@/store'
import { ComparedCardView } from './ComparedCardView'
import { DetailCardEditor } from './DetailCardEditor'
import { DetailCardView } from './DetailCardView'
import { GroupCardView } from './GroupCardView'
import { useDraggableCard } from './useDraggableCard'

/** The floating card about the last hovered entity or group; draggable via its header. */
export function DetailCard() {
  const hoveredId = useAppStore((s) => s.hoveredId)
  const visible = useAppStore((s) => s.card.visible)
  const cardEdit = useAppStore((s) => s.cardEdit)
  const document = useAppStore((s) => s.document)
  const graph = useAppStore((s) => s.graph)
  const comparison = useAppStore((s) => s.comparison)
  const shown = useAppStore(selectShownComparison)
  const readOnly = useAppStore((s) => s.isComparisonFile)
  const canEdit = useAppStore(selectCanEditDocument)
  const fileExtensions = useAppStore(useShallow((s) => s.settings.fileExtensions))
  const colourRules = useAppStore((s) => s.settings.colourRules)
  const startEditEntity = useAppStore((s) => s.startEditEntity)

  const cardRef = useRef<HTMLElement | null>(null)

  const details = useMemo(
    () =>
      hoveredId === null || comparison !== null
        ? null
        : entityDetails(document, graph, hoveredId, fileExtensions),
    [comparison, document, graph, hoveredId, fileExtensions],
  )
  const compared = useMemo(
    () =>
      hoveredId === null || comparison === null || shown === null
        ? null
        : comparedDetails(comparison, shown, hoveredId, fileExtensions),
    [comparison, shown, hoveredId, fileExtensions],
  )

  // From the Comparison rather than the graph, so that the card stays once the group is expanded.
  const group = useMemo(
    () => (shown && hoveredId !== null ? groupDetails(shown, hoveredId) : null),
    [shown, hoveredId],
  )
  const { dragging, style, headerProps } = useDraggableCard(cardRef)

  if (!visible || (cardEdit === null && !details && !compared && !group)) return null

  const editKey =
    cardEdit === null ? null : cardEdit.mode === 'create' ? '__create__' : `edit:${cardEdit.name}`

  return (
    <aside
      ref={cardRef}
      style={style}
      aria-label={group ? 'Affected entities' : 'Entity details'}
      className={cn(
        'fixed z-20 flex w-88 max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-2xl border bg-background/95 text-sm shadow-xl backdrop-blur-md select-text',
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
      ) : group ? (
        <GroupCardView
          key={hoveredId}
          details={group}
          fileExtensions={fileExtensions}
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
