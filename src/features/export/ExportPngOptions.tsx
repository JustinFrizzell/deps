import { Download } from 'lucide-react'
import { useRef, useState, type ReactNode, type RefObject } from 'react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import { useGraphController, type ExportScale, type GraphExportBounds } from '@/graph'
import { downloadFile, downloadFilename } from '@/platform'
import { useAppStore } from '@/store'
import {
  EXPORT_SCALES,
  MAX_PNG_DIMENSION,
  resolveValidScale,
  scaledDimensions,
} from './exportScale'

interface ExportPngOptionsProps {
  /** What the options open next to, and where the focus returns when they close. */
  anchorRef: RefObject<HTMLButtonElement | null>
  children: (openOptions: () => void) => ReactNode
}

/**
 * The Export PNG options, opened from the File menu. Exports the full currently-drawn graph
 * (respecting Focus and active highlights) as a PNG download. Choices persist for the session.
 */
export function ExportPngOptions({ anchorRef, children }: ExportPngOptionsProps) {
  const controller = useGraphController()
  const graph = useAppStore((s) => s.graph)
  const focusedIds = useAppStore((s) => s.focusedIds)

  const [open, setOpen] = useState(false)
  const [scale, setScale] = useState<ExportScale>(2)
  const [transparent, setTransparent] = useState(false)
  const [bounds, setBounds] = useState<GraphExportBounds | null>(null)
  const [filename, setFilename] = useState(() => downloadFilename('png'))
  const [exporting, setExporting] = useState(false)

  const entityCount = focusedIds ? focusedIds.length : graph.entities.length
  const interactedOutside = useRef(false)

  const openOptions = () => {
    const freshBounds = controller.exportBounds()
    setBounds(freshBounds)
    setScale((prev) => resolveValidScale(freshBounds, prev))
    setFilename(downloadFilename('png'))
    setOpen(true)
  }

  const activeDims = bounds ? scaledDimensions(bounds, scale) : null
  const anyDisabled =
    bounds !== null && EXPORT_SCALES.some((s) => scaledDimensions(bounds, s).exceedsLimit)

  const handleDownload = async () => {
    if (exporting || activeDims?.exceedsLimit) return
    setExporting(true)
    try {
      const downloadName = downloadFilename('png')
      const blob = await controller.exportPng({ scale, transparent })
      if (blob) {
        downloadFile(blob, downloadName)
        setOpen(false)
      }
    } finally {
      setExporting(false)
    }
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {children(openOptions)}
      <PopoverAnchor virtualRef={anchorRef} />
      <PopoverContent
        align="end"
        aria-label="Export PNG"
        className="w-72 gap-4 p-4"
        onInteractOutside={() => {
          interactedOutside.current = true
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault()
          // Like a popover with its own trigger: a click elsewhere keeps the focus it moved.
          if (!interactedOutside.current) anchorRef.current?.focus()
          interactedOutside.current = false
        }}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Export PNG</h3>
          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
            {focusedIds !== null ? `Focused · ${entityCount}` : `${entityCount} entities`}
          </span>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-foreground">Resolution</span>
            {activeDims && (
              <span className="font-mono text-muted-foreground">
                {activeDims.width.toLocaleString()} × {activeDims.height.toLocaleString()} px
              </span>
            )}
          </div>
          <div role="radiogroup" aria-label="Resolution" className="grid grid-cols-3 gap-1">
            {EXPORT_SCALES.map((option) => {
              const exceedsLimit = bounds ? scaledDimensions(bounds, option).exceedsLimit : false
              const selected = scale === option
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={exceedsLimit}
                  onClick={() => setScale(option)}
                  className={`rounded-md border py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-40 ${
                    selected
                      ? 'border-ring bg-accent text-accent-foreground'
                      : 'border-border text-muted-foreground hover:bg-muted/50'
                  }`}
                >
                  {option}x
                </button>
              )
            })}
          </div>
          {anyDisabled && (
            <p className="text-[11px] text-muted-foreground">
              Some scales exceed the {MAX_PNG_DIMENSION.toLocaleString()} px browser canvas limit.
            </p>
          )}
        </div>

        <label className="flex cursor-pointer items-center justify-between gap-3">
          <span className="text-xs font-medium">Transparent background</span>
          <Switch checked={transparent} onCheckedChange={setTransparent} />
        </label>

        <div className="flex flex-col gap-1.5">
          <Button
            size="sm"
            className="w-full"
            disabled={exporting || bounds === null || activeDims?.exceedsLimit}
            onClick={() => void handleDownload()}
          >
            <Download className="size-3.5" aria-hidden />
            {exporting ? 'Exporting…' : 'Download PNG'}
          </Button>
          <p className="truncate text-center font-mono text-[11px] text-muted-foreground">
            {filename}
          </p>
        </div>
      </PopoverContent>
    </Popover>
  )
}
