import { useState } from 'react'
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
  matches,
  isBlank = false,
  onPick,
  className,
}: {
  matches: readonly string[]
  isBlank?: boolean
  onPick(name: string): void
  className?: string
}) {
  const fileExtensions = useAppStore((s) => s.settings.fileExtensions)
  const [scrollTop, setScrollTop] = useState(0)
  const first = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN)
  const last = Math.min(matches.length, first + VISIBLE_ROWS + 2 * OVERSCAN)
  const countLabel = isBlank
    ? `${matches.length} ${matches.length === 1 ? 'entity' : 'entities'}`
    : `${matches.length} ${matches.length === 1 ? 'match' : 'matches'}`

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
      {matches.length > 0 && (
        <div
          role="list"
          aria-label="Search results"
          className="overflow-y-auto py-1"
          style={{ maxHeight: VISIBLE_ROWS * ROW_HEIGHT }}
          onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
        >
          <div className="relative" style={{ height: matches.length * ROW_HEIGHT }}>
            {matches.slice(first, last).map((name, index) => {
              const { displayName: display, namespace } = displayName(name, fileExtensions)
              return (
                <div
                  key={name}
                  role="listitem"
                  className="absolute inset-x-0"
                  style={{ top: (first + index) * ROW_HEIGHT, height: ROW_HEIGHT }}
                >
                  <button
                    type="button"
                    aria-label={name}
                    title={name}
                    tabIndex={-1}
                    onClick={() => onPick(name)}
                    className="flex size-full items-baseline gap-2 px-3 py-1.5 text-left text-sm hover:bg-muted"
                  >
                    <span className="truncate font-medium">{display}</span>
                    <span className="truncate text-xs text-muted-foreground">{namespace}</span>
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
