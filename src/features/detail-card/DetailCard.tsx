import {
  ArrowDownLeft,
  ArrowUpRight,
  ExternalLink,
  FileText,
  GitBranch,
  GripVertical,
  Pin,
  TableProperties,
  X,
} from 'lucide-react'
import { useMemo, useRef, type ReactNode } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { ColourBadge } from '@/components/palette'
import { Button } from '@/components/ui/button'
import { colourFor, displayName, entityDetails, type Json } from '@/domain'
import { useSelectAndCentre } from '@/features/selection'
import { cn } from '@/lib/utils'
import { useAppStore } from '@/store'
import { useDraggableCard } from './useDraggableCard'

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

function PropertyValue({ value }: { value: Json }) {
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

function Section({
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

/** Direct neighbours as links that select and centre the entity. */
function EntityLinks({
  icon,
  label,
  names,
  fileExtensions,
}: {
  icon: ReactNode
  label: string
  names: string[]
  fileExtensions: readonly string[]
}) {
  const selectAndCentre = useSelectAndCentre()
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
        {icon}
        <span>{label}</span>
      </div>
      {names.length === 0 ? (
        <p className="pl-4.5 text-xs text-muted-foreground/70">None</p>
      ) : (
        <ul aria-label={label} className="flex flex-wrap gap-1.5 pl-4.5">
          {names.map((name) => (
            <li key={name} className="max-w-full">
              <button
                type="button"
                aria-label={name}
                title={name}
                onClick={() => selectAndCentre(name)}
                className="max-w-full truncate rounded-md border bg-background px-2 py-0.5 text-xs transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
              >
                {displayName(name, fileExtensions).displayName}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** The floating card with the last hovered entity's details; draggable via its header. */
export function DetailCard() {
  const hoveredId = useAppStore((s) => s.hoveredId)
  const { locked, visible } = useAppStore((s) => s.card)
  const document = useAppStore((s) => s.document)
  const graph = useAppStore((s) => s.graph)
  const fileExtensions = useAppStore(useShallow((s) => s.settings.fileExtensions))
  const colourRules = useAppStore((s) => s.settings.colourRules)
  const setCardLocked = useAppStore((s) => s.setCardLocked)
  const closeCard = useAppStore((s) => s.closeCard)
  const cardRef = useRef<HTMLElement | null>(null)
  const { dragging, style, headerProps } = useDraggableCard(cardRef)
  const details = useMemo(
    () => (hoveredId === null ? null : entityDetails(document, graph, hoveredId, fileExtensions)),
    [document, graph, hoveredId, fileExtensions],
  )
  if (!visible || !details) return null
  const colour = colourFor(details.name, colourRules)

  return (
    <aside
      ref={cardRef}
      style={style}
      aria-label="Entity details"
      className={cn(
        'fixed z-20 flex w-88 flex-col overflow-hidden rounded-2xl border bg-background/95 text-sm shadow-xl backdrop-blur-md select-text',
        dragging && 'ring-2 ring-ring/40 select-none',
      )}
    >
      <header
        {...headerProps}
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
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
            {colour && <ColourBadge colour={colour} />}
            {details.undocumented && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground italic">
                Undocumented
              </span>
            )}
            <span className="rounded-full border px-2 py-0.5 text-muted-foreground">
              {details.upstreamCount} upstream · {details.downstreamCount} downstream
            </span>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <Button
            variant={locked ? 'secondary' : 'ghost'}
            size="icon-sm"
            aria-label="Pin card"
            aria-pressed={locked}
            title={locked ? 'Unpin card' : 'Pin card'}
            onClick={() => setCardLocked(!locked)}
          >
            <Pin aria-hidden className={locked ? 'fill-current' : undefined} />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Close card"
            title="Close card"
            onClick={closeCard}
          >
            <X aria-hidden />
          </Button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {(details.undocumented || details.description) && (
          <Section icon={<FileText aria-hidden className="size-3" />} label="Description">
            {details.undocumented ? (
              <p className="text-xs leading-relaxed text-muted-foreground italic">
                This entity is undocumented: it is only named in other entities&apos; dependencies.
              </p>
            ) : (
              <p className="text-[13px] leading-relaxed text-foreground/90">
                {details.description}
              </p>
            )}
          </Section>
        )}

        <Section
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
        </Section>

        {details.properties.length > 0 && (
          <Section
            icon={<TableProperties aria-hidden className="size-3" />}
            label="Properties"
            badge={
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {details.properties.length}
              </span>
            }
          >
            <table className="w-full text-xs">
              <tbody>
                {details.properties.map(([key, value]) => (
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
          </Section>
        )}

        <footer className="bg-muted/30 px-4 py-2 font-mono text-[11px] break-all text-muted-foreground">
          {details.name}
        </footer>
      </div>
    </aside>
  )
}
