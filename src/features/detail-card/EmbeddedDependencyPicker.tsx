import { Plus, Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { colourFor, displayName, type ColourRule } from '@/domain'

interface EmbeddedDependencyPickerProps {
  label: string
  candidates: string[]
  fileExtensions: readonly string[]
  colourRules: readonly ColourRule[]
  onAdd: (name: string) => void
}

/** Inline expandable searchable picker inside the Dependencies section. */
export function EmbeddedDependencyPicker({
  label,
  candidates,
  fileExtensions,
  colourRules,
  onAdd,
}: EmbeddedDependencyPickerProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const items = candidates.map((name) => ({
      name,
      parts: displayName(name, fileExtensions),
      colour: colourFor(name, colourRules),
    }))
    items.sort((a, b) => a.parts.displayName.localeCompare(b.parts.displayName))
    if (!q) return items
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(q) || item.parts.displayName.toLowerCase().includes(q),
    )
  }, [candidates, query, fileExtensions, colourRules])

  if (!open) {
    return (
      <button
        type="button"
        aria-label={`Add ${label}`}
        disabled={candidates.length === 0}
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 rounded-md border border-dashed px-2 py-0.5 text-xs text-muted-foreground transition-colors hover:border-foreground/40 hover:bg-muted/60 hover:text-foreground disabled:opacity-40"
      >
        <Plus aria-hidden className="size-3" />
        <span>Add</span>
      </button>
    )
  }

  return (
    <div className="mt-2 w-full rounded-lg border bg-muted/30 p-2">
      <div className="mb-1.5 flex items-center gap-1.5">
        <div className="relative flex-1">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-2 size-3 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            autoFocus
            aria-label={`Search ${label}`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${label.toLowerCase()}…`}
            className="h-7 bg-background pl-7 text-xs"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.stopPropagation()
                setOpen(false)
                setQuery('')
              }
            }}
          />
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          aria-label={`Close ${label} picker`}
          onClick={() => {
            setOpen(false)
            setQuery('')
          }}
        >
          <X aria-hidden className="size-3.5" />
        </Button>
      </div>

      {filtered.length === 0 ? (
        <p className="px-2 py-2.5 text-center text-xs text-muted-foreground">
          {candidates.length === 0 ? 'No eligible entities left (cycles hidden)' : 'No matches'}
        </p>
      ) : (
        <ul aria-label={`Available ${label}`} className="max-h-40 space-y-0.5 overflow-y-auto">
          {filtered.map(({ name, parts, colour }) => (
            <li key={name}>
              <button
                type="button"
                onClick={() => {
                  onAdd(name)
                  setQuery('')
                }}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
              >
                <span
                  aria-hidden
                  className="size-2 shrink-0 rounded-full bg-muted-foreground/40"
                  style={colour ? { backgroundColor: `var(--palette-${colour})` } : undefined}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium text-foreground">
                    {parts.displayName}
                  </span>
                  {parts.namespace && (
                    <span className="block truncate text-[10px] text-muted-foreground">
                      {parts.namespace}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
