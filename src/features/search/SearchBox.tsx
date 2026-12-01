import { Search, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { displayName, matchEntities } from '@/domain'
import { useSelectAndCentre } from '@/features/selection'
import { useAppStore } from '@/store'
import { SearchResults } from './SearchResults'

/**
 * The top bar's search box. Matches are highlighted on the graph (see the graph's highlight
 * effect) and listed in a dropdown while the box has focus. Enter picks the first match and Esc
 * clears the search.
 */
export function SearchBox() {
  const graph = useAppStore((s) => s.graph)
  const fileExtensions = useAppStore(useShallow((s) => s.settings.fileExtensions))
  const query = useAppStore((s) => s.searchQuery)
  const setQuery = useAppStore((s) => s.setSearchQuery)
  const selectAndCentre = useSelectAndCentre()
  const input = useRef<HTMLInputElement>(null)
  const [focused, setFocused] = useState(false)
  const isBlank = query.trim() === ''
  const items = useMemo(() => {
    if (!isBlank) return matchEntities(graph, query)
    return graph.entities
      .map((entity) => ({
        name: entity.name,
        display: displayName(entity.name, fileExtensions).displayName,
      }))
      .sort(
        (a, b) =>
          a.display.localeCompare(b.display, undefined, { sensitivity: 'base' }) ||
          a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
      )
      .map((entry) => entry.name)
  }, [graph, fileExtensions, query, isBlank])

  const pick = (name: string) => {
    selectAndCentre(name)
    input.current?.blur()
  }

  return (
    <div className="relative flex items-center">
      <Search
        className="pointer-events-none absolute left-2.5 size-4 text-muted-foreground"
        aria-hidden
      />
      <input
        ref={input}
        type="search"
        aria-label="Search entities"
        placeholder="Search entities…"
        autoComplete="off"
        spellCheck={false}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !isBlank && items[0] !== undefined) {
            event.preventDefault()
            pick(items[0])
          } else if (event.key === 'Escape') {
            event.preventDefault()
            if (query !== '') setQuery('')
            else input.current?.blur()
          }
        }}
        className="h-8 w-60 rounded-full bg-transparent pr-7 pl-8 text-sm outline-none placeholder:text-muted-foreground focus-visible:bg-muted/60 [&::-webkit-search-cancel-button]:appearance-none"
      />
      {query !== '' && (
        <button
          type="button"
          aria-label="Clear search"
          className="absolute right-2 rounded-full text-muted-foreground hover:text-foreground"
          onClick={() => {
            setQuery('')
            input.current?.focus()
          }}
        >
          <X className="size-3.5" aria-hidden />
        </button>
      )}
      {focused && (
        <SearchResults
          key={query}
          matches={items}
          isBlank={isBlank}
          onPick={pick}
          className="absolute top-full left-0 mt-3 w-80"
        />
      )}
    </div>
  )
}
