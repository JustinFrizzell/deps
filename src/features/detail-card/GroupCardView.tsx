import { ChevronRight, Flag, Zap } from 'lucide-react'
import type { ComponentPropsWithoutRef } from 'react'
import type { GroupDetails } from '@/domain'
import { counted } from '@/lib/counted'
import { CardHeader } from './CardHeader'
import { CardSection, EntityNames } from './DetailCardSections'

/** Members are never changed. */
const unmarked = (names: readonly string[]) => names.map((name) => ({ name }))

interface GroupCardViewProps {
  details: GroupDetails
  fileExtensions: readonly string[]
  dragging: boolean
  headerProps: ComponentPropsWithoutRef<'header'>
}

/** The card of a group of Affected entities: what causes it, then what it reaches. */
export function GroupCardView({
  details: { causes, final, finalOutside, between },
  fileExtensions,
  dragging,
  headerProps,
}: GroupCardViewProps) {
  return (
    <>
      <CardHeader dragging={dragging} headerProps={headerProps}>
        <h2 className="pt-1 text-base leading-tight font-semibold">
          {final.length + between.length} Affected
        </h2>
      </CardHeader>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <CardSection icon={<Zap aria-hidden className="size-3" />} label="Caused by">
          {/* Many causes scroll, so that the final entities stay in view. */}
          <div className="-m-1 max-h-29 overflow-y-auto p-1">
            <EntityNames label="Caused by" entities={causes} fileExtensions={fileExtensions} />
          </div>
        </CardSection>
        {final.length > 0 && (
          <CardSection
            icon={<Flag aria-hidden className="size-3" />}
            label={counted(final.length, 'final entity', 'final entities')}
          >
            <EntityNames
              label="Final entities"
              entities={unmarked(final)}
              fileExtensions={fileExtensions}
            />
          </CardSection>
        )}
        {finalOutside.length > 0 && (
          <CardSection
            icon={<Flag aria-hidden className="size-3" />}
            label={`${counted(finalOutside.length, 'final entity', 'final entities')} outside this group`}
          >
            <EntityNames
              label="Final entities outside this group"
              entities={finalOutside}
              fileExtensions={fileExtensions}
            />
          </CardSection>
        )}
        {between.length > 0 && (
          <details className="group px-4 py-3">
            <summary className="flex cursor-pointer list-none items-center gap-1 rounded-sm text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
              <ChevronRight aria-hidden className="size-3.5 group-open:rotate-90" />
              {between.length} in between
            </summary>
            <div className="pt-2">
              <EntityNames
                label="In between"
                entities={unmarked(between)}
                fileExtensions={fileExtensions}
              />
            </div>
          </details>
        )}
      </div>
    </>
  )
}
