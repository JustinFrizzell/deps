// PROTOTYPE: variant E. No graph: each changed entity, and what its Changes finally reach.
import { ArrowRight } from 'lucide-react'
import { useAppStore } from '@/store'
import type { ChangedEntity, Comparison } from './compare'
import { changeMark, ChangeLine, MarkBadge, plural, useDisplayName } from './ui'

const openCard = (name: string) =>
  useAppStore.setState({ hoveredId: name, card: { locked: true, visible: true } })

function Chips({ names }: { names: string[] }) {
  const display = useDisplayName()
  return (
    <ul className="flex flex-wrap gap-1.5">
      {names.map((name) => (
        <li key={name} className="max-w-full">
          <button
            type="button"
            title={name}
            onClick={() => openCard(name)}
            className="max-w-full truncate rounded-md border bg-background px-2 py-1 text-xs hover:bg-muted"
          >
            <span className="text-muted-foreground">{display(name).namespace} </span>
            <span className="font-medium">{display(name).displayName}</span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function Changed({ entity }: { entity: ChangedEntity }) {
  const { displayName, namespace } = useDisplayName()(entity.name)
  return (
    <div className="min-w-0 space-y-2">
      <button
        type="button"
        onClick={() => openCard(entity.name)}
        className="flex items-start gap-2 text-left hover:underline"
      >
        <MarkBadge mark={entity.mark} className="mt-0.5 size-6 text-sm" />
        <span className="min-w-0">
          <span className="block text-xs text-muted-foreground">{namespace}</span>
          <span className="block leading-tight font-semibold break-all">{displayName}</span>
        </span>
      </button>
      <ul className="space-y-1 pl-8 text-xs text-muted-foreground">
        {entity.changes.map((change, i) => (
          <li key={i} className="flex gap-1.5">
            <MarkBadge mark={changeMark(change)} className="size-4 text-[10px]" />
            <span className="min-w-0 flex-1">
              <ChangeLine change={change} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function ImpactSummary({ comparison }: { comparison: Comparison }) {
  const hasDependents = new Set(comparison.graph.dependencies.map((d) => d.upstream))
  const withImpact = comparison.changed.filter((c) => c.affected.size > 0)
  const withoutImpact = comparison.changed.filter((c) => c.affected.size === 0)
  return (
    <div className="absolute inset-0 overflow-y-auto pt-32 pb-24">
      <div className="mx-auto max-w-5xl space-y-4 px-6">
        {withImpact.map((entity) => {
          const ends = [...entity.affected].filter((name) => !hasDependents.has(name)).sort()
          const between = [...entity.affected].filter((name) => hasDependents.has(name)).sort()
          return (
            <section
              key={entity.name}
              className="grid grid-cols-[minmax(0,2fr)_auto_minmax(0,3fr)] gap-5 rounded-2xl border bg-background p-5 text-sm shadow-sm"
            >
              <Changed entity={entity} />
              <ArrowRight aria-label="affects" className="mt-1 size-5 text-muted-foreground" />
              <div className="min-w-0 space-y-3">
                <h2 className="font-semibold">
                  {entity.affected.size} Affected
                  {ends.length > 0 && (
                    <span className="font-normal text-muted-foreground">
                      , ending in {ends.length}
                    </span>
                  )}
                </h2>
                <Chips names={ends} />
                {between.length > 0 && (
                  <details>
                    <summary className="cursor-pointer text-xs text-muted-foreground">
                      {between.length} in between
                    </summary>
                    <div className="pt-2">
                      <Chips names={between} />
                    </div>
                  </details>
                )}
              </div>
            </section>
          )
        })}
        {withoutImpact.length > 0 && (
          <section className="rounded-2xl border bg-background p-5 text-sm shadow-sm">
            <h2 className="mb-4 font-semibold">
              {plural(withoutImpact.length, 'other changed entity').replace('entitys', 'entities')}{' '}
              <span className="font-normal text-muted-foreground">with nothing Affected</span>
            </h2>
            <div className="grid grid-cols-2 gap-5">
              {withoutImpact.map((entity) => (
                <Changed key={entity.name} entity={entity} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
