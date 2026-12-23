import { GripVertical, Pin, X } from 'lucide-react'
import type { ComponentPropsWithoutRef, CSSProperties, ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import type { PaletteColour } from '@/domain'
import { cn } from '@/lib/utils'
import { useAppStore } from '@/store'

/** The part of a card that it is dragged by, with the buttons to pin and close it. */
export function CardHeader({
  children,
  actions,
  colour,
  dragging,
  headerProps,
}: {
  children: ReactNode
  /** Buttons before Pin and Close. */
  actions?: ReactNode
  colour?: PaletteColour | null
  dragging: boolean
  headerProps: ComponentPropsWithoutRef<'header'>
}) {
  const locked = useAppStore((s) => s.card.locked)
  const setCardLocked = useAppStore((s) => s.setCardLocked)
  const closeCard = useAppStore((s) => s.closeCard)
  const style: CSSProperties | undefined = colour
    ? { backgroundColor: `color-mix(in oklch, var(--palette-${colour}) 16%, transparent)` }
    : undefined
  return (
    <header
      {...headerProps}
      data-colour={colour ?? undefined}
      style={style}
      title="Drag to move · Double-click to reset"
      className={cn(
        'flex shrink-0 items-start gap-2 border-b px-4 py-3',
        dragging ? 'cursor-grabbing' : 'cursor-grab',
      )}
    >
      <GripVertical aria-hidden className="mt-1 size-4 shrink-0 text-muted-foreground/50" />
      <div className="min-w-0 flex-1">{children}</div>
      <div className="flex shrink-0 items-center gap-0.5">
        {actions}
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
  )
}
