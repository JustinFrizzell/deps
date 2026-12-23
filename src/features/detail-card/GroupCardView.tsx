import { ChevronRight, Flag, Zap } from 'lucide-react'
import type { ComponentPropsWithoutRef } from 'react'
import type { GroupDetails } from '@/domain'
import { CardHeader } from './CardHeader'
import { CardSection, EntityNames } from './DetailCardSections'

interface GroupCardViewProps {
  details: GroupDetails
  fileExtensions: readonly string[]
  dragging: boolean
  headerProps: ComponentPropsWithoutRef<'header'>
}

/** The card of a group of Affected entities: what causes it, then what it reaches. */
export function GroupCardView({
  details: { causes, final, between },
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
            <EntityNames
              label="Caused by"
              names={causes.map(({ name }) => name)}
              marks={new Map(causes.map(({ name, mark }) => [name, mark]))}
              fileExtensions={fileExtensions}
            />
          </div>
        </CardSection>
        <CardSection
          icon={<Flag aria-hidden className="size-3" />}
          label={`${final.length} final ${final.length === 1 ? 'entity' : 'entities'}`}
        >
          {final.length > 0 ? (
            <EntityNames label="Final entities" names={final} fileExtensions={fileExtensions} />
          ) : (
            <p className="text-xs text-muted-foreground">
              None here: entities outside this group depend on it.
            </p>
          )}
        </CardSection>
        {between.length > 0 && (
          <details className="group px-4 py-3">
            <summary className="flex cursor-pointer list-none items-center gap-1 rounded-sm text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
              <ChevronRight aria-hidden className="size-3.5 group-open:rotate-90" />
              {between.length} in between
            </summary>
            <div className="pt-2">
              <EntityNames label="In between" names={between} fileExtensions={fileExtensions} />
            </div>
          </details>
        )}
      </div>
    </>
  )
}
