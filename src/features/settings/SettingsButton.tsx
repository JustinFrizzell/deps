import { Settings2, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Separator } from '@/components/ui/separator'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { hasErrors } from '@/domain'
import { useAppStore } from '@/store'
import { ColourRulesEditor } from './ColourRulesEditor'

/**
 * The top bar's Settings button and the panel it opens. Changes apply live and are written into
 * the document's `settings` as overrides only (see the store's updateSettings). They are disabled
 * while the applied document has Validation errors, since its text can't be patched safely.
 */
export function SettingsButton() {
  const blocked = useAppStore((s) => hasErrors(s.diagnostics))
  const storageAvailable = useAppStore((s) => s.storageAvailable)
  const clearBrowserData = useAppStore((s) => s.clearBrowserData)
  const [open, setOpen] = useState(false)
  const colourRulesId = useId()
  return (
    <Popover open={open} onOpenChange={setOpen}>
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
        </fieldset>
        <Separator />
        <section className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">Browser data</h3>
          <div className="flex items-center justify-between gap-4">
            <p className="text-xs text-muted-foreground">
              {storageAvailable
                ? 'Deletes all saved Local edits across documents and resets the theme preference.'
                : 'Browser storage is unavailable.'}
            </p>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm" disabled={!storageAvailable}>
                  <Trash2 aria-hidden />
                  Clear browser data
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Clear browser data?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This deletes all saved Local edits across every dep2 document and resets your
                    light/dark theme preference to match your system. The current view will reset to
                    the original document. You can't undo this.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    onClick={() => {
                      clearBrowserData()
                      setOpen(false)
                    }}
                  >
                    Clear
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </section>
      </PopoverContent>
    </Popover>
  )
}
