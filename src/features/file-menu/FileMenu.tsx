import { Braces, File, FileCode, FolderOpen, ImageDown } from 'lucide-react'
import { useRef, useState } from 'react'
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
import { refuseDuringEdit, useOpenFile } from '@/features/open-file'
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

/**
 * The top bar's File menu: every action that opens or saves a file. A Comparison file is read-only,
 * so there it only saves.
 */
export function FileMenu() {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const pickerRef = useRef<HTMLInputElement>(null)
  const openFile = useOpenFile()
  // Set when an item opens something else, which should take the focus once the menu has closed.
  const afterClose = useRef<(() => void) | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  // Never over the menu, where it would take the Escape that should close the menu. The press that
  // opens the menu only closes a tooltip that already shows, not one that is about to.
  const [tooltipOpen, setTooltipOpen] = useState(false)
  const invalid = useAppStore((s) => hasErrors(s.diagnostics))
  const canOpen = useAppStore((s) => !s.isComparisonFile)
  const isEmpty = useAppStore((s) => (s.focusedIds ?? s.graph.entities).length === 0)

  return (
    <ExportPngOptions anchorRef={triggerRef}>
      {(openPngOptions) => (
        <DropdownMenu
          open={menuOpen}
          onOpenChange={(open) => {
            setMenuOpen(open)
            setTooltipOpen(false)
          }}
        >
          <Tooltip
            open={tooltipOpen && !menuOpen}
            onOpenChange={(open) => setTooltipOpen(open && !menuOpen)}
          >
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
          {canOpen && (
            <input
              ref={pickerRef}
              type="file"
              accept=".json,.html,.htm"
              hidden
              onChange={({ currentTarget: input }) => {
                const file = input.files?.[0]
                // Otherwise choosing the same file again wouldn't fire a change event.
                input.value = ''
                if (file) void openFile(file)
              }}
            />
          )}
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
            {canOpen && (
              <DropdownMenuItem
                onSelect={() => {
                  if (refuseDuringEdit()) return
                  // Not once the menu has closed: browsers only show a picker on a user action.
                  pickerRef.current?.click()
                }}
              >
                <FolderOpen aria-hidden className="size-3.5" />
                Open…
              </DropdownMenuItem>
            )}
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
