import { Search, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { matchEntities } from '@/domain'
import { useGraphController } from '@/graph'
import { useAppStore } from '@/store'
import { SearchResults } from './SearchResults'

/**
 * The top bar's search box. Matches are highlighted on the graph (see the graph's highlight
 * effect) and listed in a dropdown while the box has focus. Enter picks the first match and Esc
 * clears the search.
 */
export function SearchBox() {
  const graph = useAppStore((s) => s.graph)
  const query = useAppStore((s) => s.searchQuery)
  const setQuery = useAppStore((s) => s.setSearchQuery)
  const select = useAppStore((s) => s.select)
  const controller = useGraphController()
  const input = useRef<HTMLInputElement>(null)
  const [focused, setFocused] = useState(false)
  const matches = useMemo(() => matchEntities(graph, query), [graph, query])

  const pick = (name: string) => {
    select(name)
    controller.centre(name)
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
          if (event.key === 'Enter' && matches[0] !== undefined) {
            event.preventDefault()
            pick(matches[0])
          } else if (event.key === 'Escape') {
            event.preventDefault()
            setQuery('')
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
      {focused && query.trim() !== '' && (
        <SearchResults
          key={query}
          matches={matches}
          onPick={pick}
          className="absolute top-full left-0 mt-3 w-80"
        />
      )}
    </div>
  )
}
