import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAppStore } from '@/store'

/** Bottom-centre pill shown while Focus is active, with a button to exit Focus. */
export function FocusStatus() {
  const focusedIds = useAppStore((s) => s.focusedIds)
  const totalCount = useAppStore((s) => s.graph.entities.length)
  const exitFocus = useAppStore((s) => s.exitFocus)
  if (focusedIds === null) return null
  return (
    <section
      aria-label="Focus"
      className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full border bg-background/85 py-1 pr-1 pl-3 text-xs text-muted-foreground shadow-lg backdrop-blur-md"
    >
      <span>
        Focused · {focusedIds.length} of {totalCount}
      </span>
      <Button
        variant="ghost"
        size="icon-xs"
        aria-label="Exit focus"
        className="rounded-full"
        onClick={exitFocus}
      >
        <X aria-hidden />
      </Button>
    </section>
  )
}
