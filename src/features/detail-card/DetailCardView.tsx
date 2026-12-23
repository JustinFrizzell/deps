import {
  ArrowDownLeft,
  ArrowUpRight,
  FileText,
  GitBranch,
  GripVertical,
  Pencil,
  Pin,
  X,
} from 'lucide-react'
import type { ComponentPropsWithoutRef } from 'react'
import { Button } from '@/components/ui/button'
import { colourFor, type ColourRule, type EntityDetails } from '@/domain'
import { cn } from '@/lib/utils'
import { CardSection, EntityLinks, PropertiesSection } from './DetailCardSections'

interface DetailCardViewProps {
  details: EntityDetails
  fileExtensions: readonly string[]
  colourRules: readonly ColourRule[]
  /** Leaves out the Edit button. */
  readOnly: boolean
  canEdit: boolean
  locked: boolean
  dragging: boolean
  headerProps: ComponentPropsWithoutRef<'header'>
  onEdit: () => void
  onToggleLocked: () => void
  onClose: () => void
}

/** Read-only view mode for DetailCard. */
export function DetailCardView({
  details,
  fileExtensions,
  colourRules,
  readOnly,
  canEdit,
  locked,
  dragging,
  headerProps,
  onEdit,
  onToggleLocked,
  onClose,
}: DetailCardViewProps) {
  const colour = colourFor(details.name, colourRules)

  return (
    <>
      <header
        {...headerProps}
        data-colour={colour ?? undefined}
        style={
          colour
            ? { backgroundColor: `color-mix(in oklch, var(--palette-${colour}) 16%, transparent)` }
            : undefined
        }
        title="Drag to move · Double-click to reset"
        className={cn(
          'flex shrink-0 items-start gap-2 border-b px-4 py-3',
          dragging ? 'cursor-grabbing' : 'cursor-grab',
        )}
      >
        <GripVertical aria-hidden className="mt-1 size-4 shrink-0 text-muted-foreground/50" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs text-muted-foreground">{details.namespace || '—'}</div>
          <h2 className="text-base leading-tight font-semibold break-all">{details.displayName}</h2>
          {details.undocumented && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground italic">
                Undocumented
              </span>
            </div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {!readOnly && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Edit entity"
              title={canEdit ? 'Edit entity' : 'Fix document errors before editing'}
              disabled={!canEdit}
              onClick={onEdit}
            >
              <Pencil aria-hidden />
            </Button>
          )}
          <Button
            variant={locked ? 'secondary' : 'ghost'}
            size="icon-sm"
            aria-label="Pin card"
            aria-pressed={locked}
            title={locked ? 'Unpin card' : 'Pin card'}
            onClick={onToggleLocked}
          >
            <Pin aria-hidden className={locked ? 'fill-current' : undefined} />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Close card"
            title="Close card"
            onClick={onClose}
          >
            <X aria-hidden />
          </Button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {(details.undocumented || details.description) && (
          <CardSection icon={<FileText aria-hidden className="size-3" />} label="Description">
            {details.undocumented ? (
              <p className="text-xs leading-relaxed text-muted-foreground italic">
                This entity is undocumented: it is only named in other entities&apos; dependencies.
              </p>
            ) : (
              <p className="text-[13px] leading-relaxed text-foreground/90">
                {details.description}
              </p>
            )}
          </CardSection>
        )}

        <CardSection
          icon={<GitBranch aria-hidden className="size-3" />}
          label="Dependencies"
          badge={
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {details.dependsOn.length} in · {details.usedBy.length} out
            </span>
          }
        >
          <div className="space-y-3">
            <EntityLinks
              icon={<ArrowUpRight aria-hidden className="size-3.5" />}
              label="Depends on"
              names={details.dependsOn}
              fileExtensions={fileExtensions}
            />
            <EntityLinks
              icon={<ArrowDownLeft aria-hidden className="size-3.5" />}
              label="Used by"
              names={details.usedBy}
              fileExtensions={fileExtensions}
            />
          </div>
        </CardSection>

        <PropertiesSection properties={details.properties} />

        <footer className="border-t bg-muted/30 px-4 py-2">
          <span className="font-mono text-[11px] break-all text-muted-foreground">
            {details.name}
          </span>
        </footer>
      </div>
    </>
  )
}
