import { ArrowDownLeft, ArrowUpRight, ExternalLink, GitBranch, TableProperties } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { displayName, entityNames, type Json, type MarkedName, type NameParts } from '@/domain'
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

/** The entity's Namespace and Display name, at the top of its card. */
export function EntityHeading({ namespace, displayName }: NameParts) {
  return (
    <>
      <div className="truncate text-xs text-muted-foreground">{namespace || '—'}</div>
      <h2 className="text-base leading-tight font-semibold break-all">{displayName}</h2>
    </>
  )
}

/** The entity's full name, at the bottom of its card. */
export function EntityNameFooter({ name }: { name: string }) {
  return (
    <footer className="border-t bg-muted/30 px-4 py-2">
      <span className="font-mono text-[11px] break-all text-muted-foreground">{name}</span>
    </footer>
  )
}

/** In place of an Undocumented entity's description. */
export function UndocumentedNote() {
  return (
    <p className="text-xs leading-relaxed text-muted-foreground italic">
      This entity is undocumented: it is only named in other entities&apos; dependencies.
    </p>
  )
}

export function PropertiesSection<Value>({
  properties,
  readOnlyHint,
  tableClassName,
  children,
}: {
  properties: readonly [key: string, value: Value][]
  readOnlyHint?: boolean
  tableClassName?: string
  /** Renders a property's value. */
  children: (value: Value) => ReactNode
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
      <table className={cn('w-full text-xs', tableClassName)}>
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
              <td className="py-1.5 align-top">{children(value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </CardSection>
  )
}

/** The entity's direct dependencies and dependents, with any marks. */
export function DependenciesSection({
  dependsOn,
  usedBy,
  badge,
  fileExtensions,
}: {
  dependsOn: readonly MarkedName[]
  usedBy: readonly MarkedName[]
  badge?: ReactNode
  fileExtensions: readonly string[]
}) {
  return (
    <CardSection
      icon={<GitBranch aria-hidden className="size-3" />}
      label="Dependencies"
      badge={badge}
    >
      <div className="space-y-3">
        <EntityLinks
          icon={<ArrowUpRight aria-hidden className="size-3.5" />}
          label="Depends on"
          entities={dependsOn}
          fileExtensions={fileExtensions}
        />
        <EntityLinks
          icon={<ArrowDownLeft aria-hidden className="size-3.5" />}
          label="Used by"
          entities={usedBy}
          fileExtensions={fileExtensions}
        />
      </div>
    </CardSection>
  )
}

function EntityLinks({
  icon,
  label,
  entities,
  fileExtensions,
}: {
  icon: ReactNode
  label: string
  entities: readonly MarkedName[]
  fileExtensions: readonly string[]
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
        {icon}
        <span>{label}</span>
      </div>
      <div className="pl-4.5">
        {entities.length === 0 ? (
          <p className="text-xs text-muted-foreground/70">None</p>
        ) : (
          <EntityNames label={label} entities={entities} fileExtensions={fileExtensions} />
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
  entities,
  fileExtensions,
}: {
  label: string
  entities: readonly MarkedName[]
  fileExtensions: readonly string[]
}) {
  const selectAndCentre = useSelectAndCentre()
  const graph = useAppStore((s) => s.graph)
  const available = useMemo(() => new Set(entityNames(graph)), [graph])
  return (
    <ul aria-label={label} className="flex flex-wrap gap-1.5">
      {entities.map(({ name, mark }) => (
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
      ))}
    </ul>
  )
}
