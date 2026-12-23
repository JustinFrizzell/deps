// PROTOTYPE: a read-only Detail card showing old and new values together.
import { Pin, X } from 'lucide-react'
import { useRef, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import type { Json, LoadResult } from '@/domain'
import { useDraggableCard } from '@/features/detail-card/useDraggableCard'
import { useSelectAndCentre } from '@/features/selection'
import { useAppStore } from '@/store'
import type { AffectedGroup } from './condense'
import { allProperties, isAltered, type Comparison, type Mark } from './compare'
import { MarkBadge, plural, useDisplayName } from './ui'

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="space-y-1.5 border-b px-4 py-3 last:border-b-0">
      <h3 className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
        {label}
      </h3>
      {children}
    </section>
  )
}

function OldAndNew({ before, after }: { before?: Json; after?: Json }) {
  const text = (value: Json) => (typeof value === 'string' ? value : JSON.stringify(value))
  if (JSON.stringify(before) === JSON.stringify(after)) {
    return <span className="break-words">{after === undefined ? '—' : text(after)}</span>
  }
  return (
    <span className="block space-y-1">
      {before !== undefined && (
        <span className="flex gap-1.5">
          <MarkBadge mark="removed" />
          <s className="min-w-0 break-words text-muted-foreground">{text(before)}</s>
        </span>
      )}
      {after !== undefined && (
        <span className="flex gap-1.5">
          <MarkBadge mark="added" />
          <span className="min-w-0 break-words">{text(after)}</span>
        </span>
      )}
    </span>
  )
}

function Names({ names, marks }: { names: string[]; marks?: Map<string, Mark> }) {
  const selectAndCentre = useSelectAndCentre()
  const display = useDisplayName()
  if (names.length === 0) return <p className="text-xs text-muted-foreground">None</p>
  return (
    <ul className="flex flex-wrap gap-1.5">
      {names.map((name) => {
        const mark = marks?.get(name)
        return (
          <li key={name} className="max-w-full">
            <button
              type="button"
              title={name}
              onClick={() => {
                selectAndCentre(name)
                useAppStore.setState({ hoveredId: name })
              }}
              className="flex max-w-full items-center gap-1 rounded-md border bg-background px-1.5 py-0.5 text-xs hover:bg-muted"
            >
              {mark && <MarkBadge mark={mark} />}
              <span className="truncate">{display(name).displayName}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

/** Direct neighbours in either version, changed ones first. */
function neighbours(comparison: Comparison, name: string, side: 'upstream' | 'downstream') {
  const other = side === 'upstream' ? 'downstream' : 'upstream'
  const marks = new Map<string, Mark>()
  for (const { dependency, mark } of comparison.dependencyMarks) {
    if (dependency[other] === name) marks.set(dependency[side], mark)
  }
  const names = comparison.graph.dependencies.filter((d) => d[other] === name).map((d) => d[side])
  names.sort((a, b) => Number(marks.has(b)) - Number(marks.has(a)))
  return { names, marks }
}

const descriptionIn = ({ graph }: LoadResult, name: string) =>
  graph.entities.find((e) => e.name === name)?.description

export function ComparisonCard({
  comparison,
  groups,
}: {
  comparison: Comparison
  groups: readonly AffectedGroup[]
}) {
  const name = useAppStore((s) => s.hoveredId)
  const { locked, visible } = useAppStore((s) => s.card)
  const setCardLocked = useAppStore((s) => s.setCardLocked)
  const closeCard = useAppStore((s) => s.closeCard)
  const cardRef = useRef<HTMLElement | null>(null)
  const { style, headerProps } = useDraggableCard(cardRef)
  const display = useDisplayName()

  const group = groups.find((g) => g.id === name)
  if (visible && group) {
    // The final entities matter most: nothing depends on them, so they are what people see.
    const hasDependents = new Set(comparison.graph.dependencies.map((d) => d.upstream))
    const members = [...group.members].sort()
    const ends = members.filter((member) => !hasDependents.has(member))
    const between = members.filter((member) => hasDependents.has(member))
    return (
      <aside
        ref={cardRef}
        style={style}
        aria-label="Affected entities"
        className="fixed z-20 flex w-88 flex-col overflow-y-auto rounded-2xl border bg-background/95 text-sm shadow-xl backdrop-blur-md"
      >
        <Section label={`${group.members.length} Affected by`}>
          <Names
            names={group.causes}
            marks={new Map(group.causes.map((c) => [c, comparison.changedByName.get(c)!.mark]))}
          />
        </Section>
        <Section label={`Ends in ${ends.length}`}>
          <Names names={ends} />
        </Section>
        {between.length > 0 && (
          <Section label="On the way">
            <details>
              <summary className="cursor-pointer text-xs text-muted-foreground">
                {between.length} in between
              </summary>
              <div className="pt-2">
                <Names names={between} />
              </div>
            </details>
          </Section>
        )}
      </aside>
    )
  }
  if (!visible || name === null || !comparison.graph.entities.some((e) => e.name === name)) {
    return null
  }
  const { before, after } = comparison
  const changed = comparison.changedByName.get(name)
  const causes = comparison.changed.filter((c) => c.downstream.has(name)).map((c) => c.name)
  const documented = changed?.changes.find((c) => c.type === 'documented')
  const renamed = changed?.changes.find((c) => c.type === 'renamed')
  const properties = allProperties(before, after, name).sort(
    (a, b) => Number(isAltered(b)) - Number(isAltered(a)),
  )
  const upstream = neighbours(comparison, name, 'upstream')
  const downstream = neighbours(comparison, name, 'downstream')

  return (
    <aside
      ref={cardRef}
      style={style}
      aria-label="Entity details"
      className="fixed z-20 flex w-88 flex-col overflow-hidden rounded-2xl border bg-background/95 text-sm shadow-xl backdrop-blur-md"
    >
      <header {...headerProps} className="flex cursor-grab items-start gap-2 border-b px-4 py-3">
        {changed && <MarkBadge mark={changed.mark} className="mt-0.5 size-6 text-sm" />}
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs text-muted-foreground">
            {display(name).namespace || '—'}
          </div>
          <h2 className="text-base leading-tight font-semibold break-all">
            {display(name).displayName}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {changed
              ? `${plural(changed.changes.length, 'Change')} · ${changed.affected.size} Affected`
              : causes.length > 0
                ? 'Affected'
                : 'Not changed or Affected'}
          </p>
        </div>
        <Button
          variant={locked ? 'secondary' : 'ghost'}
          size="icon-sm"
          aria-label="Pin card"
          aria-pressed={locked}
          onClick={() => setCardLocked(!locked)}
        >
          <Pin aria-hidden className={locked ? 'fill-current' : undefined} />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label="Close card" onClick={closeCard}>
          <X aria-hidden />
        </Button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {causes.length > 0 && (
          <Section
            label={`Downstream of ${plural(causes.length, 'changed entity').replace('entitys', 'entities')}`}
          >
            <Names
              names={causes}
              marks={new Map(causes.map((c) => [c, comparison.changedByName.get(c)!.mark]))}
            />
          </Section>
        )}
        {documented?.type === 'documented' && (
          <Section label="Documented">
            <OldAndNew
              before={documented.documented ? 'Undocumented' : 'Documented'}
              after={documented.documented ? 'Documented' : 'Undocumented'}
            />
          </Section>
        )}
        {renamed?.type === 'renamed' && (
          <Section label="Likely renamed">
            <OldAndNew before={renamed.from} after={name} />
          </Section>
        )}
        <Section label="Description">
          <OldAndNew before={descriptionIn(before, name)} after={descriptionIn(after, name)} />
        </Section>
        <Section label="Depends on">
          <Names {...upstream} />
        </Section>
        <Section label="Used by">
          <Names {...downstream} />
        </Section>
        {properties.length > 0 && (
          <Section label="Properties">
            <dl className="space-y-2 text-xs">
              {properties.map((property) => (
                <div key={property.key} className="grid grid-cols-[38%_1fr] gap-2">
                  <dt className="break-words text-muted-foreground">{property.key}</dt>
                  <dd className="min-w-0">
                    <OldAndNew before={property.before} after={property.after} />
                  </dd>
                </div>
              ))}
            </dl>
          </Section>
        )}
      </div>
    </aside>
  )
}
