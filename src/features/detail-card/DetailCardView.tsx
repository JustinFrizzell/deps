import { FileText, Pencil } from 'lucide-react'
import type { ComponentPropsWithoutRef } from 'react'
import { Button } from '@/components/ui/button'
import { colourFor, type ColourRule, type EntityDetails } from '@/domain'
import { CardHeader } from './CardHeader'
import {
  CardSection,
  DependenciesSection,
  EntityHeading,
  EntityNameFooter,
  PropertiesSection,
  PropertyValue,
  UndocumentedNote,
} from './DetailCardSections'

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
        <EntityHeading {...details} />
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
              <UndocumentedNote />
            ) : (
              <p className="text-[13px] leading-relaxed text-foreground/90">
                {details.description}
              </p>
            )}
          </CardSection>
        )}

        <DependenciesSection
          dependsOn={details.dependsOn.map((name) => ({ name }))}
          usedBy={details.usedBy.map((name) => ({ name }))}
          badge={
            <span className="text-[11px] text-muted-foreground tabular-nums">
              {details.dependsOn.length} in · {details.usedBy.length} out
            </span>
          }
          fileExtensions={fileExtensions}
        />

        <PropertiesSection properties={details.properties}>
          {(value) => <PropertyValue value={value} />}
        </PropertiesSection>

        <EntityNameFooter name={details.name} />
      </div>
    </>
  )
}
