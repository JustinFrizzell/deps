import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  DiagramFlowHorizontal,
  Focus,
  Maximize,
  Minus,
  Plus,
  type LucideIcon,
} from 'lucide-react'
import { useMemo } from 'react'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Separator } from '@/components/ui/separator'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { useGraphController } from '@/graph'
import { focusTarget, useAppStore, type TraceMode } from '@/store'
import {
  CONTROL_SHORTCUTS,
  TRACE_SHORTCUTS,
  useCanvasShortcuts,
  ZOOM_STEP,
} from './useCanvasShortcuts'

const TRACE_MODES: { mode: TraceMode; label: string; icon: LucideIcon }[] = [
  { mode: 'upstream', label: 'Upstream', icon: ArrowLeft },
  { mode: 'downstream', label: 'Downstream', icon: ArrowRight },
  { mode: 'both-directions', label: 'Both directions', icon: ArrowLeftRight },
  { mode: 'all-connected', label: 'All connected', icon: DiagramFlowHorizontal },
]

function ControlButton({
  label,
  shortcut,
  icon: Icon,
  onClick,
  disabled,
}: {
  label: string
  shortcut: string
  icon: LucideIcon
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={label}
          disabled={disabled}
          onClick={onClick}
        >
          <Icon aria-hidden />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="left">
        {label}
        <Kbd>{shortcut}</Kbd>
      </TooltipContent>
    </Tooltip>
  )
}

function FocusButton() {
  const graph = useAppStore((s) => s.graph)
  const focusedIds = useAppStore((s) => s.focusedIds)
  const selectedId = useAppStore((s) => s.selectedId)
  const traceMode = useAppStore((s) => s.traceMode)
  const searchQuery = useAppStore((s) => s.searchQuery)
  const focus = useAppStore((s) => s.focus)
  const target = useMemo(
    () => focusTarget({ graph, focusedIds, selectedId, traceMode, searchQuery }),
    [graph, focusedIds, selectedId, traceMode, searchQuery],
  )
  return (
    <ControlButton
      label="Focus"
      shortcut={CONTROL_SHORTCUTS.focus}
      icon={Focus}
      disabled={target === null}
      onClick={() => {
        if (target !== null) focus(target)
      }}
    />
  )
}

/** Upstream, Downstream, Both directions and All connected: at most one on, and only with a Selected entity. */
function TraceToggles() {
  const hasSelection = useAppStore((s) => s.selectedId !== null)
  const traceMode = useAppStore((s) => s.traceMode)
  const setTraceMode = useAppStore((s) => s.setTraceMode)
  return (
    <ToggleGroup
      type="single"
      orientation="vertical"
      aria-label="Trace"
      value={traceMode ?? ''}
      onValueChange={(value) => setTraceMode((value || null) as TraceMode | null)}
      disabled={!hasSelection}
    >
      {TRACE_MODES.map(({ mode, label, icon: Icon }) => (
        <Tooltip key={mode}>
          <TooltipTrigger asChild>
            {/* TooltipTrigger replaces data-state, so show "on" from aria-checked instead. */}
            <ToggleGroupItem
              value={mode}
              aria-label={label}
              className="size-8 aria-checked:bg-muted"
            >
              <Icon aria-hidden />
            </ToggleGroupItem>
          </TooltipTrigger>
          <TooltipContent side="left">
            {label}
            <Kbd>{TRACE_SHORTCUTS[mode]}</Kbd>
          </TooltipContent>
        </Tooltip>
      ))}
    </ToggleGroup>
  )
}

/** The vertical stack at the bottom right of the canvas. */
export function CanvasControls() {
  const graph = useGraphController()
  useCanvasShortcuts()
  return (
    <TooltipProvider>
      <div
        role="toolbar"
        aria-label="Canvas controls"
        aria-orientation="vertical"
        className="absolute right-4 bottom-4 flex flex-col items-center gap-1 rounded-2xl border bg-background/85 p-1 shadow-lg backdrop-blur-md"
      >
        <ControlButton
          label="Zoom in"
          shortcut={CONTROL_SHORTCUTS.zoomIn}
          icon={Plus}
          onClick={() => graph.zoomBy(ZOOM_STEP)}
        />
        <ControlButton
          label="Zoom out"
          shortcut={CONTROL_SHORTCUTS.zoomOut}
          icon={Minus}
          onClick={() => graph.zoomBy(1 / ZOOM_STEP)}
        />
        <ControlButton
          label="Reset to fit"
          shortcut={CONTROL_SHORTCUTS.fit}
          icon={Maximize}
          onClick={() => graph.fit()}
        />
        <FocusButton />
        <Separator className="my-1 w-6!" />
        <TraceToggles />
      </div>
    </TooltipProvider>
  )
}
