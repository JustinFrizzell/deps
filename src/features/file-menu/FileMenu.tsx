import { Braces, File, FileCode, ImageDown } from 'lucide-react'
import { useRef } from 'react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { hasErrors } from '@/domain'
import { ExportPngOptions } from '@/features/export'
import { downloadFile, downloadFilename, viewerCopy } from '@/platform'
import { useAppStore } from '@/store'

/** Saves the whole applied Document, with its text exactly as applied. */
function downloadJson() {
  const { appliedText } = useAppStore.getState()
  downloadFile(new Blob([appliedText], { type: 'application/json' }), downloadFilename('json'))
}

/** Saves a copy of this viewer with the whole applied Document injected. */
function downloadHtmlViewer() {
  const { appliedText } = useAppStore.getState()
  downloadFile(new Blob([viewerCopy(appliedText)], { type: 'text/html' }), downloadFilename('html'))
}

/** The top bar's File menu: every action that saves the Document or graph to a file. */
export function FileMenu() {
  const triggerRef = useRef<HTMLButtonElement>(null)
  // Set when an item opens something else, which should take the focus once the menu has closed.
  const afterClose = useRef<(() => void) | null>(null)
  const invalid = useAppStore((s) => hasErrors(s.diagnostics))
  const isEmpty = useAppStore((s) => (s.focusedIds ?? s.graph.entities).length === 0)

  return (
    <ExportPngOptions anchorRef={triggerRef}>
      {(openPngOptions) => (
        <DropdownMenu>
          <Tooltip>
            <TooltipTrigger asChild>
              <DropdownMenuTrigger asChild>
                <Button
                  ref={triggerRef}
                  variant="ghost"
                  size="icon"
                  className="rounded-full"
                  aria-label="File"
                >
                  <File />
                </Button>
              </DropdownMenuTrigger>
            </TooltipTrigger>
            <TooltipContent>File</TooltipContent>
          </Tooltip>
          <DropdownMenuContent
            align="end"
            className="w-auto"
            onCloseAutoFocus={(event) => {
              if (!afterClose.current) return
              event.preventDefault()
              afterClose.current()
              afterClose.current = null
            }}
          >
            <DropdownMenuItem disabled={invalid} onSelect={downloadJson}>
              <Braces aria-hidden className="size-3.5" />
              Download JSON
            </DropdownMenuItem>
            <DropdownMenuItem disabled={invalid} onSelect={downloadHtmlViewer}>
              <FileCode aria-hidden className="size-3.5" />
              Download as HTML viewer
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={isEmpty}
              onSelect={() => {
                afterClose.current = openPngOptions
              }}
            >
              <ImageDown aria-hidden className="size-3.5" />
              Export PNG…
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </ExportPngOptions>
  )
}
