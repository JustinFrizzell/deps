import { ArrowDownLeft, ArrowUpRight, FileText, GitBranch, Pencil } from 'lucide-react'
import type { ComponentPropsWithoutRef } from 'react'
import { Button } from '@/components/ui/button'
import { colourFor, type ColourRule, type EntityDetails } from '@/domain'
import { CardHeader } from './CardHeader'
import { CardSection, EntityLinks, PropertiesSection } from './DetailCardSections'

interface DetailCardViewProps {
  details: EntityDetails
  fileExtensions: readonly string[]
  colourRules: readonly ColourRule[]
  /** Leaves out the Edit button. */
  readOnly: boolean
  canEdit: boolean
  dragging: boolean
  headerProps: ComponentPropsWithoutRef<'header'>
  onEdit: () => void
}

/** Read-only view mode for DetailCard. */
export function DetailCardView({
  details,
  fileExtensions,
  colourRules,
  readOnly,
  canEdit,
  dragging,
  headerProps,
  onEdit,
}: DetailCardViewProps) {
  const colour = colourFor(details.name, colourRules)

  return (
    <>
      <CardHeader
        colour={colour}
        dragging={dragging}
        headerProps={headerProps}
        actions={
          !readOnly && (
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
          )
        }
      >
        <div className="truncate text-xs text-muted-foreground">{details.namespace || '—'}</div>
        <h2 className="text-base leading-tight font-semibold break-all">{details.displayName}</h2>
        {details.undocumented && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground italic">
              Undocumented
            </span>
          </div>
        )}
      </CardHeader>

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
