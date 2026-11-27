import { Settings2 } from 'lucide-react'
import { useId } from 'react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { hasErrors } from '@/domain'
import { useAppStore } from '@/store'
import { ColourRulesEditor } from './ColourRulesEditor'
import { NodeSizePicker } from './NodeSizePicker'

/**
 * The top bar's Settings button and the panel it opens. Changes apply live and are written into
 * the document's `settings` as overrides only (see the store's updateSettings). They are disabled
 * while the applied document has Validation errors, since its text can't be patched safely.
 */
export function SettingsButton() {
  const blocked = useAppStore((s) => hasErrors(s.diagnostics))
  const nodeSizeId = useId()
  const colourRulesId = useId()
  return (
    <Popover>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" className="rounded-full" aria-label="Settings">
              <Settings2 />
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>Settings</TooltipContent>
      </Tooltip>
      <PopoverContent align="end" aria-label="Settings" className="w-[440px] gap-4 p-4">
        {blocked && (
          <p className="text-sm text-destructive">
            Fix the Validation errors in Edit data to change Settings.
          </p>
        )}
        <fieldset disabled={blocked} className="contents">
          <section className="flex flex-col gap-2">
            <h3 id={colourRulesId} className="text-sm font-semibold">
              Colour rules
            </h3>
            <ColourRulesEditor aria-labelledby={colourRulesId} />
            <p className="text-xs text-muted-foreground">
              Matches anywhere in the full name, ignoring case. The first match in this order wins.
            </p>
          </section>
          <section className="flex items-center justify-between">
            <h3 id={nodeSizeId} className="text-sm font-semibold">
              Node size
            </h3>
            <NodeSizePicker aria-labelledby={nodeSizeId} />
          </section>
        </fieldset>
      </PopoverContent>
    </Popover>
  )
}
