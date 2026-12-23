import { useMemo, useState } from 'react'
import { displayName } from '@/domain'
import { cn } from '@/lib/utils'
import { useAppStore } from '@/store'

const ROW_HEIGHT = 32
const VISIBLE_ROWS = 10
const OVERSCAN = 5

/**
 * Every match, with no cap. Only the rows in view are rendered, so thousands of matches still
 * scroll smoothly.
 */
export function SearchResults({
  items,
  isBlank = false,
  onPick,
  className,
}: {
  items: readonly string[]
  isBlank?: boolean
  onPick(name: string): void
  className?: string
}) {
  const fileExtensions = useAppStore((s) => s.settings.fileExtensions)
  const graph = useAppStore((s) => s.graph)
  const oldNames = useMemo(
    () => new Map(graph.entities.map((e) => [e.name, e.renamedFrom])),
    [graph],
  )
  const [scrollTop, setScrollTop] = useState(0)
  const first = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN)
  const last = Math.min(items.length, first + VISIBLE_ROWS + 2 * OVERSCAN)
  const countLabel = isBlank
    ? `${items.length} ${items.length === 1 ? 'entity' : 'entities'}`
    : `${items.length} ${items.length === 1 ? 'match' : 'matches'}`

  return (
    <div
      className={cn(
        'overflow-hidden rounded-xl border bg-popover text-popover-foreground shadow-lg',
        className,
      )}
      // Keep focus in the search box, so clicking a result doesn't close the list first.
      onMouseDown={(event) => event.preventDefault()}
    >
      <div className="border-b px-3 py-2 text-xs text-muted-foreground" aria-live="polite">
        {countLabel}
      </div>
      {items.length > 0 && (
        <div
          role="list"
          aria-label="Search results"
          className="overflow-y-auto py-1"
          style={{ maxHeight: VISIBLE_ROWS * ROW_HEIGHT }}
          onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
        >
          <div className="relative" style={{ height: items.length * ROW_HEIGHT }}>
            {items.slice(first, last).map((name, index) => {
              const { displayName: display, namespace } = displayName(name, fileExtensions)
              const oldName = oldNames.get(name)
              const label = oldName === undefined ? name : `${name}, likely renamed from ${oldName}`
              return (
                <div
                  key={name}
                  role="listitem"
                  className="absolute inset-x-0"
                  style={{ top: (first + index) * ROW_HEIGHT, height: ROW_HEIGHT }}
                >
                  <button
                    type="button"
                    aria-label={label}
                    title={label}
                    tabIndex={-1}
                    onClick={() => onPick(name)}
                    className="flex size-full items-baseline gap-2 px-3 py-1.5 text-left text-sm hover:bg-muted"
                  >
                    <span
                      className={cn(
                        'truncate font-medium',
                        // Leaves the room to the name, which the old one would otherwise squeeze.
                        oldName !== undefined && 'max-w-3/5 shrink-0',
                      )}
                    >
                      {display}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {oldName === undefined ? namespace : `likely was ${oldName}`}
                    </span>
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
