import {
  ArrowDownLeft,
  ArrowUpRight,
  BookOpen,
  FileText,
  GitBranch,
  PenLine,
  TableProperties,
  Zap,
} from 'lucide-react'
import type { ComponentPropsWithoutRef, ReactNode } from 'react'
import {
  colourFor,
  type ColourRule,
  type ComparedDetails,
  type ComparedValue,
  type Json,
  type MarkedName,
} from '@/domain'
import { MarkBadge } from '@/features/comparison'
import { MARK_LABELS } from '@/lib/marks'
import { CardHeader } from './CardHeader'
import { CardSection, EntityLinks, EntityNames, PropertyValue } from './DetailCardSections'

const count = (number: number, one: string, many: string) =>
  `${number} ${number === 1 ? one : many}`

/** For the lists of entities, which take names and marks apart. */
const namesAndMarks = (entities: readonly MarkedName[]) => ({
  names: entities.map(({ name }) => name),
  marks: new Map(entities.flatMap(({ name, mark }) => (mark ? [[name, mark] as const] : []))),
})

/** One version's value, on its mark's colour. The label is for screen readers. */
function MarkedValue({
  mark,
  label,
  children,
}: {
  mark: 'added' | 'removed'
  label: string
  children: ReactNode
}) {
  return (
    <div
      style={{ backgroundColor: `color-mix(in oklch, var(--mark-${mark}) 12%, transparent)` }}
      className="flex items-start gap-1.5 rounded-md p-1"
    >
      <MarkBadge mark={mark} />
      <div className="min-w-0 flex-1">
        <span className="sr-only">{label}: </span>
        {children}
      </div>
    </div>
  )
}

/** The value if it isn't altered, or else the old value above the new one, each marked. */
function OldAndNew<T extends Json>({
  value,
  children,
}: {
  value: ComparedValue<T>
  children: (value: T) => ReactNode
}) {
  if ('value' in value) return children(value.value)
  const { before, after } = value
  return (
    <div className="space-y-1">
      {before !== undefined && (
        <MarkedValue mark="removed" label={after === undefined ? 'Removed' : 'Old value'}>
          {children(before)}
        </MarkedValue>
      )}
      {after !== undefined && (
        <MarkedValue mark="added" label={before === undefined ? 'Added' : 'New value'}>
          {children(after)}
        </MarkedValue>
      )}
    </div>
  )
}

/** What the Comparison says about the entity as a whole. */
function Status({ mark, changeCount, affects, affected }: ComparedDetails) {
  if (!mark) return affected ? 'Affected' : 'Unchanged'
  return (
    <>
      <MarkBadge mark={mark} />
      <span>
        <span className="font-medium text-foreground">{MARK_LABELS[mark]}</span>
        {` · ${count(changeCount, 'Change', 'Changes')} · affects ${count(affects, 'entity', 'entities')}`}
      </span>
    </>
  )
}

interface ComparedCardViewProps {
  details: ComparedDetails
  fileExtensions: readonly string[]
  colourRules: readonly ColourRule[]
  dragging: boolean
  headerProps: ComponentPropsWithoutRef<'header'>
}

/** The Detail card in a Comparison: an entity's old and new values together. */
export function ComparedCardView({
  details,
  fileExtensions,
  colourRules,
  dragging,
  headerProps,
}: ComparedCardViewProps) {
  const { renamedFrom, documented, description, properties, downstreamOf, dependsOn, usedBy } =
    details
  const undocumented = 'value' in documented && !documented.value
  return (
    <>
      <CardHeader
        colour={colourFor(details.name, colourRules)}
        dragging={dragging}
        headerProps={headerProps}
      >
        <div className="truncate text-xs text-muted-foreground">{details.namespace || '—'}</div>
        <h2 className="text-base leading-tight font-semibold break-all">{details.displayName}</h2>
        <div className="mt-1.5 flex items-start gap-1.5 text-xs text-muted-foreground">
          <Status {...details} />
        </div>
      </CardHeader>

      <div className="min-h-0 flex-1 overflow-y-auto wrap-anywhere">
        {downstreamOf.length > 0 && (
          <CardSection icon={<Zap aria-hidden className="size-3" />} label="Downstream of">
            {/* Many of them scroll, so that the rest of the card stays in view. */}
            <div className="-m-1 max-h-29 overflow-y-auto p-1">
              <EntityNames
                label="Downstream of"
                {...namesAndMarks(downstreamOf)}
                fileExtensions={fileExtensions}
              />
            </div>
          </CardSection>
        )}

        {renamedFrom !== undefined && (
          <CardSection icon={<PenLine aria-hidden className="size-3" />} label="Likely renamed">
            <div className="text-xs">
              <OldAndNew value={{ before: renamedFrom, after: details.name }}>
                {(name) => name}
              </OldAndNew>
            </div>
          </CardSection>
        )}

        {!('value' in documented) && (
          <CardSection icon={<BookOpen aria-hidden className="size-3" />} label="Documentation">
            <div className="text-xs">
              <OldAndNew value={documented}>
                {(value) => (value ? 'Documented' : 'Undocumented')}
              </OldAndNew>
            </div>
          </CardSection>
        )}

        {(undocumented || description) && (
          <CardSection icon={<FileText aria-hidden className="size-3" />} label="Description">
            {description ? (
              <div className="text-[13px] leading-relaxed text-foreground/90">
                <OldAndNew value={description}>
                  {(value) => value || <PropertyValue value={value} />}
                </OldAndNew>
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-muted-foreground italic">
                This entity is undocumented: it is only named in other entities&apos; dependencies.
              </p>
            )}
          </CardSection>
        )}

        <CardSection icon={<GitBranch aria-hidden className="size-3" />} label="Dependencies">
          <div className="space-y-3">
            <EntityLinks
              icon={<ArrowUpRight aria-hidden className="size-3.5" />}
              label="Depends on"
              {...namesAndMarks(dependsOn)}
              fileExtensions={fileExtensions}
            />
            <EntityLinks
              icon={<ArrowDownLeft aria-hidden className="size-3.5" />}
              label="Used by"
              {...namesAndMarks(usedBy)}
              fileExtensions={fileExtensions}
            />
          </div>
        </CardSection>

        {properties.length > 0 && (
          <CardSection
            icon={<TableProperties aria-hidden className="size-3" />}
            label="Properties"
            badge={
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {properties.length}
              </span>
            }
          >
            <table className="w-full table-fixed text-xs">
              <tbody>
                {properties.map(([key, value]) => (
                  <tr key={key} className="border-t first:border-t-0">
                    <th
                      scope="row"
                      title={key}
                      className="w-[38%] py-1.5 pr-2 text-left align-top font-medium text-muted-foreground"
                    >
                      {key}
                    </th>
                    <td className="py-1.5 align-top">
                      <OldAndNew value={value}>
                        {(value) => <PropertyValue value={value} />}
                      </OldAndNew>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardSection>
        )}

        <footer className="border-t bg-muted/30 px-4 py-2">
          <span className="font-mono text-[11px] break-all text-muted-foreground">
            {details.name}
          </span>
        </footer>
      </div>
    </>
  )
}
