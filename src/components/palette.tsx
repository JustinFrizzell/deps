import { cn } from '@/lib/utils'
import type { PaletteColour } from '@/domain'
import { PALETTE_LABELS } from '@/lib/palette'

/** A dot in a Palette colour; follows the theme through the `--palette-*` CSS tokens. */
export function ColourSwatch({ colour, className }: { colour: PaletteColour; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('inline-block size-3.5 shrink-0 rounded-full ring-1 ring-black/10', className)}
      style={{ background: `var(--palette-${colour})` }}
    />
  )
}

/** A Palette colour's swatch and name, as shown on the detail card. */
export function ColourBadge({ colour }: { colour: PaletteColour }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs">
      <ColourSwatch colour={colour} className="size-2.5" />
      {PALETTE_LABELS[colour]}
    </span>
  )
}
