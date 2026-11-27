import { ArrowDown, ArrowUp } from 'lucide-react'
import { cn } from '@/lib/utils'
import { ColourSwatch } from '@/components/palette'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import type { ColourRule } from '@/domain'
import { PALETTE_LABELS } from '@/lib/palette'
import { useAppStore } from '@/store'

/** One row per Palette colour, in priority order: match text, on/off and reorder. */
export function ColourRulesEditor({
  'aria-labelledby': labelledBy,
}: {
  'aria-labelledby': string
}) {
  const rules = useAppStore((s) => s.settings.colourRules)
  const updateSettings = useAppStore((s) => s.updateSettings)
  const update = (index: number, change: Partial<ColourRule>) =>
    updateSettings({
      colourRules: rules.map((rule, i) => (i === index ? { ...rule, ...change } : rule)),
    })
  const move = (index: number, by: -1 | 1) => {
    const reordered = [...rules]
    ;[reordered[index], reordered[index + by]] = [reordered[index + by]!, reordered[index]!]
    updateSettings({ colourRules: reordered })
  }
  return (
    <ol aria-labelledby={labelledBy} className="flex flex-col gap-1.5">
      {rules.map((rule, i) => {
        const label = PALETTE_LABELS[rule.colour]
        return (
          <li key={rule.colour} className="flex items-center gap-2">
            <span className="w-3 text-right text-xs text-muted-foreground tabular-nums">
              {i + 1}
            </span>
            <ColourSwatch colour={rule.colour} className={cn(!rule.enabled && 'opacity-40')} />
            <span className={cn('w-14 text-sm', !rule.enabled && 'text-muted-foreground')}>
              {label}
            </span>
            <Input
              aria-label={`${label} match text`}
              placeholder="Match text…"
              className="h-7 flex-1"
              value={rule.match}
              onChange={(event) => update(i, { match: event.target.value })}
            />
            <Switch
              aria-label={`${label} enabled`}
              checked={rule.enabled}
              onCheckedChange={(enabled) => update(i, { enabled })}
            />
            <div className="flex">
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={`Move ${label} up`}
                disabled={i === 0}
                onClick={() => move(i, -1)}
              >
                <ArrowUp />
              </Button>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={`Move ${label} down`}
                disabled={i === rules.length - 1}
                onClick={() => move(i, 1)}
              >
                <ArrowDown />
              </Button>
            </div>
          </li>
        )
      })}
    </ol>
  )
}
