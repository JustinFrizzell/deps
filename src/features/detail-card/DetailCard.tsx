import { Pin, X } from 'lucide-react'
import { useMemo, type ReactNode } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { ColourBadge } from '@/components/palette'
import { Button } from '@/components/ui/button'
import { colourFor, displayName, entityDetails } from '@/domain'
import { useGraphController } from '@/graph'
import { useAppStore } from '@/store'

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h3 className="text-xs font-medium text-muted-foreground">{label}</h3>
      {children}
    </section>
  )
}

/** Direct neighbours as links that select and centre the entity. */
function EntityLinks({
  label,
  names,
  fileExtensions,
}: {
  label: string
  names: string[]
  fileExtensions: readonly string[]
}) {
  const graph = useGraphController()
  const select = useAppStore((s) => s.select)
  return (
    <Section label={label}>
      {names.length === 0 ? (
        <p className="text-xs text-muted-foreground">None</p>
      ) : (
        <ul aria-label={label} className="flex flex-wrap gap-1">
          {names.map((name) => (
            <li key={name} className="max-w-full">
              <button
                type="button"
                aria-label={name}
                title={name}
                onClick={() => {
                  select(name)
                  graph.centre(name)
                }}
                className="max-w-full truncate rounded-md border px-1.5 py-0.5 text-xs outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
              >
                {displayName(name, fileExtensions).displayName}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}

/** The floating card on the right with the last hovered entity's details. */
export function DetailCard() {
  const hoveredId = useAppStore((s) => s.hoveredId)
  const { locked, visible } = useAppStore((s) => s.card)
  const document = useAppStore((s) => s.document)
  const graph = useAppStore((s) => s.graph)
  const fileExtensions = useAppStore(useShallow((s) => s.settings.fileExtensions))
  const colourRules = useAppStore((s) => s.settings.colourRules)
  const setCardLocked = useAppStore((s) => s.setCardLocked)
  const closeCard = useAppStore((s) => s.closeCard)
  const details = useMemo(
    () => (hoveredId === null ? null : entityDetails(document, graph, hoveredId, fileExtensions)),
    [document, graph, hoveredId, fileExtensions],
  )
  if (!visible || !details) return null
  const colour = colourFor(details.name, colourRules)

  return (
    <aside
      aria-label="Entity details"
      className="absolute top-20 right-18 flex max-h-[calc(100%-6rem)] w-80 flex-col gap-3 overflow-y-auto rounded-2xl border bg-background/90 p-4 text-sm shadow-xl backdrop-blur-md"
    >
      <div className="flex items-start gap-1">
        <div className="min-w-0 flex-1">
          <div className="truncate text-xs text-muted-foreground">{details.namespace || '—'}</div>
          <h2 className="text-base leading-tight font-semibold break-all">{details.displayName}</h2>
        </div>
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
      <div className="flex flex-wrap gap-1.5 text-xs">
        {colour && <ColourBadge colour={colour} />}
        {details.undocumented && (
          <span className="rounded-md bg-muted px-1.5 py-0.5 italic">Undocumented</span>
        )}
        <span className="rounded-md border px-1.5 py-0.5">
          {details.upstreamCount} upstream · {details.downstreamCount} downstream
        </span>
      </div>
      {details.undocumented ? (
        <p className="text-muted-foreground">
          This entity is undocumented: it is only named in other entities' dependencies.
        </p>
      ) : (
        details.description && <p>{details.description}</p>
      )}
      <EntityLinks label="Depends on" names={details.dependsOn} fileExtensions={fileExtensions} />
      <EntityLinks label="Used by" names={details.usedBy} fileExtensions={fileExtensions} />
      {details.properties.length > 0 && (
        <Section label="Properties">
          <table className="w-full text-xs">
            <tbody>
              {details.properties.map(([key, value]) => (
                <tr key={key} className="border-t first:border-t-0">
                  <th
                    scope="row"
                    className="py-1 pr-2 text-left align-top font-normal whitespace-nowrap text-muted-foreground"
                  >
                    {key}
                  </th>
                  <td className="py-1 font-mono break-all">{value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Section>
      )}
      <div className="text-[11px] break-all text-muted-foreground">{details.name}</div>
    </aside>
  )
}
