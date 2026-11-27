import { Maximize, Minus, Plus, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useGraphController } from '@/graph'

const ZOOM_STEP = 1.25

function ControlButton({
  label,
  icon: Icon,
  onClick,
}: {
  label: string
  icon: LucideIcon
  onClick: () => void
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={label} onClick={onClick}>
          <Icon aria-hidden />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="left">{label}</TooltipContent>
    </Tooltip>
  )
}

/** The vertical stack at the bottom right of the canvas. */
export function CanvasControls() {
  const graph = useGraphController()
  return (
    <TooltipProvider>
      <div
        role="toolbar"
        aria-label="Canvas controls"
        aria-orientation="vertical"
        className="absolute right-4 bottom-4 flex flex-col items-center gap-1 rounded-2xl border bg-background/85 p-1 shadow-lg backdrop-blur-md"
      >
        <ControlButton label="Zoom in" icon={Plus} onClick={() => graph.zoomBy(ZOOM_STEP)} />
        <ControlButton label="Zoom out" icon={Minus} onClick={() => graph.zoomBy(1 / ZOOM_STEP)} />
        <ControlButton label="Reset to fit" icon={Maximize} onClick={() => graph.resetLayout()} />
      </div>
    </TooltipProvider>
  )
}
