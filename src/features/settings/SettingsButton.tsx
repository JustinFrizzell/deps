import { Settings2 } from 'lucide-react'
import { useId } from 'react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { NodeSizePicker } from './NodeSizePicker'

/**
 * The top bar's Settings button and the panel it opens. Changes apply live and are written into
 * the document's `settings` as overrides only (see the store's updateSettings).
 */
export function SettingsButton() {
  const nodeSizeId = useId()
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
        <section className="flex items-center justify-between">
          <h3 id={nodeSizeId} className="text-sm font-semibold">
            Node size
          </h3>
          <NodeSizePicker aria-labelledby={nodeSizeId} />
        </section>
      </PopoverContent>
    </Popover>
  )
}
