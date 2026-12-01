import { Download, ImageDown } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useGraphController, type ExportScale, type GraphExportBounds } from '@/graph'
import { useAppStore } from '@/store'
import {
  EXPORT_SCALES,
  MAX_PNG_DIMENSION,
  formatExportFilename,
  resolveValidScale,
  scaledDimensions,
} from './exportFilename'

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * The top bar's Export PNG button and popover. Exports the full currently-drawn graph
 * (respecting Focus and active highlights) as a PNG download. Choices persist for the session.
 */
export function ExportButton() {
  const controller = useGraphController()
  const graph = useAppStore((s) => s.graph)
  const focusedIds = useAppStore((s) => s.focusedIds)

  const [open, setOpen] = useState(false)
  const [scale, setScale] = useState<ExportScale>(2)
  const [transparent, setTransparent] = useState(false)
  const [bounds, setBounds] = useState<GraphExportBounds | null>(null)
  const [filename, setFilename] = useState(() => formatExportFilename())
  const [exporting, setExporting] = useState(false)

  const entityCount = focusedIds ? focusedIds.length : graph.entities.length
  const isEmpty = entityCount === 0

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      const freshBounds = controller.exportBounds()
      setBounds(freshBounds)
      setScale((prev) => resolveValidScale(freshBounds, prev))
      setFilename(formatExportFilename())
    }
    setOpen(nextOpen)
  }

  const activeDims = bounds ? scaledDimensions(bounds, scale) : null
  const anyDisabled =
    bounds !== null && EXPORT_SCALES.some((s) => scaledDimensions(bounds, s).exceedsLimit)

  const handleDownload = async () => {
    if (exporting || activeDims?.exceedsLimit) return
    setExporting(true)
    try {
      const downloadName = formatExportFilename()
      const blob = await controller.exportPng({ scale, transparent })
      if (blob) {
        triggerDownload(blob, downloadName)
        setOpen(false)
      }
    } finally {
      setExporting(false)
    }
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full"
              aria-label="Export PNG"
              disabled={isEmpty}
            >
              <ImageDown />
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>Export PNG</TooltipContent>
      </Tooltip>
      <PopoverContent align="end" aria-label="Export PNG" className="w-72 gap-4 p-4">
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
