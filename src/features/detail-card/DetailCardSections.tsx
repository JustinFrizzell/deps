import { ExternalLink, TableProperties } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { displayName, entityNames, type Json, type Mark } from '@/domain'
import { MarkBadge } from '@/features/comparison'
import { useSelectAndCentre } from '@/features/selection'
import { MARK_LABELS } from '@/lib/marks'
import { cn } from '@/lib/utils'
import { useAppStore } from '@/store'

function isHttpUrl(value: string): boolean {
  if (value !== value.trim() || value.length === 0) return false
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

function PropertyScalar({ value }: { value: Json }) {
  if (typeof value === 'string') {
    if (value === '') {
      return <span className="font-mono text-muted-foreground">&quot;&quot;</span>
    }
    if (isHttpUrl(value)) {
      return (
        <a
          href={value}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex max-w-full items-baseline gap-1 break-all text-primary underline decoration-primary/40 underline-offset-2 hover:decoration-primary"
        >
          <span>{value}</span>
          <ExternalLink aria-hidden className="inline size-3 shrink-0 translate-y-0.5 opacity-70" />
        </a>
      )
    }
    return <span className="break-words">{value}</span>
  }
  return <span className="font-mono break-all">{JSON.stringify(value)}</span>
}

export function PropertyValue({ value }: { value: Json }) {
  if (Array.isArray(value)) {
    if (value.length === 0) {
      return <span className="font-mono text-muted-foreground">[]</span>
    }
    return (
      <ul className="space-y-1">
        {value.map((item, idx) => (
          <li key={idx} className="leading-snug">
            <PropertyScalar value={item} />
          </li>
        ))}
      </ul>
    )
  }
  return <PropertyScalar value={value} />
}

export function CardSection({
  icon,
  label,
  badge,
  children,
}: {
  icon: ReactNode
  label: string
  badge?: ReactNode
  children: ReactNode
}) {
  return (
    <section className="space-y-2 border-b px-4 py-3 last:border-b-0">
      <div className="flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
          {icon}
          <span>{label}</span>
        </h3>
        {badge}
      </div>
      {children}
    </section>
  )
}

export function PropertiesSection({
  properties,
  readOnlyHint,
}: {
  properties: [key: string, value: Json][]
  readOnlyHint?: boolean
}) {
  if (properties.length === 0) return null
  return (
    <CardSection
      icon={<TableProperties aria-hidden className="size-3" />}
      label="Properties"
      badge={
        <span className="text-[11px] text-muted-foreground tabular-nums">
          {properties.length}
          {readOnlyHint ? ' · read-only' : ''}
        </span>
      }
    >
      <table className="w-full text-xs">
        <tbody>
          {properties.map(([key, value]) => (
            <tr key={key} className="border-t first:border-t-0">
              <th
                scope="row"
                title={key}
                className="w-[38%] py-1.5 pr-2 text-left align-top font-medium break-words text-muted-foreground"
              >
                {key}
              </th>
              <td className="py-1.5 align-top">
                <PropertyValue value={value} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </CardSection>
  )
}

/** Direct neighbours, as an entity's card lists them, with any marks. */
export function EntityLinks({
  icon,
  label,
  names,
  marks,
  fileExtensions,
}: {
  icon: ReactNode
  label: string
  names: string[]
  marks?: ReadonlyMap<string, Mark>
  fileExtensions: readonly string[]
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
        {icon}
        <span>{label}</span>
      </div>
      <div className="pl-4.5">
        {names.length === 0 ? (
          <p className="text-xs text-muted-foreground/70">None</p>
        ) : (
          <EntityNames label={label} names={names} marks={marks} fileExtensions={fileExtensions} />
        )}
      </div>
    </div>
  )
}

/**
 * Entities as links that select and centre them, with any marks. Those that a Comparison
 * neither draws nor has inside a collapsed group are disabled.
 */
export function EntityNames({
  label,
  names,
  marks,
  fileExtensions,
}: {
  label: string
  names: readonly string[]
  marks?: ReadonlyMap<string, Mark>
  fileExtensions: readonly string[]
}) {
  const selectAndCentre = useSelectAndCentre()
  const graph = useAppStore((s) => s.graph)
  const available = useMemo(() => new Set(entityNames(graph)), [graph])
  return (
    <ul aria-label={label} className="flex flex-wrap gap-1.5">
      {names.map((name) => {
        const mark = marks?.get(name)
        return (
          <li key={name} className="max-w-full">
            <button
              type="button"
              aria-label={mark ? `${name}, ${MARK_LABELS[mark].toLowerCase()}` : name}
              title={name}
              disabled={!available.has(name)}
              onClick={() => selectAndCentre(name)}
              className={cn(
                'max-w-full truncate rounded-md border bg-background px-2 py-0.5 text-xs transition-colors outline-none enabled:hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:border-dashed disabled:text-muted-foreground',
                mark && 'flex items-center gap-1.5 pl-1',
              )}
            >
              {mark && <MarkBadge mark={mark} />}
              <span className="truncate">{displayName(name, fileExtensions).displayName}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
