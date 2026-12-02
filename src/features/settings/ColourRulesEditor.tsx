import { ArrowDown, ArrowUp, Check, ChevronDown, Plus, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { ColourSwatch } from '@/components/palette'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import { PALETTE_COLOURS, type ColourRule, type PaletteColour } from '@/domain'
import { PALETTE_LABELS } from '@/lib/palette'
import { cn } from '@/lib/utils'
import { useAppStore } from '@/store'

/** Picks the least-used Palette colour (breaking ties in palette order). */
function nextPaletteColour(rules: readonly ColourRule[]): PaletteColour {
  const counts = new Map<PaletteColour, number>(PALETTE_COLOURS.map((c) => [c, 0]))
  for (const rule of rules) counts.set(rule.colour, (counts.get(rule.colour) ?? 0) + 1)
  let best: PaletteColour = PALETTE_COLOURS[0]
  let min = counts.get(best)!
  for (const colour of PALETTE_COLOURS) {
    const count = counts.get(colour)!
    if (count < min) {
      best = colour
      min = count
    }
  }
  return best
}

function ColourPicker({
  ruleNumber,
  colour,
  enabled,
  onSelect,
}: {
  ruleNumber: number
  colour: PaletteColour
  enabled: boolean
  onSelect: (colour: PaletteColour) => void
}) {
  const [open, setOpen] = useState(false)
  const label = PALETTE_LABELS[colour]
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-7 gap-1 px-1.5"
          aria-label={`Rule ${ruleNumber} colour: ${label}`}
        >
          <ColourSwatch colour={colour} className={cn(!enabled && 'opacity-40')} />
          <ChevronDown className="size-3 text-muted-foreground" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={`Choose colour for rule ${ruleNumber}`}
        className="w-36 gap-0.5 p-1"
      >
        {PALETTE_COLOURS.map((option) => {
          const selected = option === colour
          return (
            <button
              key={option}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                onSelect(option)
                setOpen(false)
              }}
              className={cn(
                'flex items-center gap-2 rounded-sm px-2 py-1 text-left text-sm hover:bg-accent hover:text-accent-foreground',
                selected && 'bg-accent/60 font-medium',
              )}
            >
              <ColourSwatch colour={option} />
              <span className="flex-1">{PALETTE_LABELS[option]}</span>
              {selected && <Check className="size-3.5 text-muted-foreground" aria-hidden />}
            </button>
          )
        })}
      </PopoverContent>
    </Popover>
  )
}

/** Ordered list of Colour rules: palette picker, match text, on/off, reorder, remove, and add. */
export function ColourRulesEditor({
  'aria-labelledby': labelledBy,
}: {
  'aria-labelledby': string
}) {
  const rules = useAppStore((s) => s.settings.colourRules)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])
  const pendingFocusIndex = useRef<number | null>(null)

  useEffect(() => {
    const index = pendingFocusIndex.current
    if (index === null) return
    pendingFocusIndex.current = null
    const input = inputRefs.current[index]
    if (input) {
      input.focus()
      input.scrollIntoView({ block: 'nearest' })
    }
  }, [rules.length])

  const update = (index: number, change: Partial<ColourRule>) =>
    updateSettings({
      colourRules: rules.map((rule, i) => (i === index ? { ...rule, ...change } : rule)),
    })

  const move = (index: number, by: -1 | 1) => {
    const reordered = [...rules]
    ;[reordered[index], reordered[index + by]] = [reordered[index + by]!, reordered[index]!]
    updateSettings({ colourRules: reordered })
  }

  const remove = (index: number) =>
    updateSettings({ colourRules: rules.filter((_, i) => i !== index) })

  const add = () => {
    pendingFocusIndex.current = rules.length
    updateSettings({
      colourRules: [...rules, { colour: nextPaletteColour(rules), match: '', enabled: true }],
    })
  }

  return (
    <div className="flex flex-col gap-2">
      {rules.length === 0 ? (
        <p className="py-1 text-xs text-muted-foreground">
          No colour rules yet. Add one to highlight matching entities.
        </p>
      ) : (
        <ol
          aria-labelledby={labelledBy}
          className="flex max-h-64 flex-col gap-1.5 overflow-y-auto pr-0.5"
        >
          {rules.map((rule, i) => {
            const ruleNumber = i + 1
            return (
              <li key={i} className="flex items-center gap-1.5">
                <span className="w-4 text-right text-xs text-muted-foreground tabular-nums">
                  {ruleNumber}
                </span>
                <ColourPicker
                  ruleNumber={ruleNumber}
                  colour={rule.colour}
                  enabled={rule.enabled}
                  onSelect={(colour) => update(i, { colour })}
                />
                <Input
                  ref={(el) => {
                    inputRefs.current[i] = el
                  }}
                  aria-label={`Rule ${ruleNumber} match text`}
                  placeholder="Match text…"
                  className="h-7 flex-1"
                  value={rule.match}
                  onChange={(event) => update(i, { match: event.target.value })}
                />
                <Switch
                  aria-label={`Rule ${ruleNumber} enabled`}
                  checked={rule.enabled}
                  onCheckedChange={(enabled) => update(i, { enabled })}
                />
                <div className="flex">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Move rule ${ruleNumber} up`}
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Move rule ${ruleNumber} down`}
                    disabled={i === rules.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Remove rule ${ruleNumber}`}
                    onClick={() => remove(i)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </li>
            )
          })}
        </ol>
      )}
      <Button type="button" variant="outline" size="sm" className="self-start" onClick={add}>
        <Plus aria-hidden />
        Add rule
      </Button>
    </div>
  )
}
