import { Workflow } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { EditDataButton } from '@/features/editor'
import { SettingsButton } from '@/features/settings'
import { ThemeToggle } from '@/features/theme'

// Injected at build time by vite.config.ts from the package manifest.
const version = document.querySelector<HTMLMetaElement>('meta[name="dep2-version"]')?.content

export function TopBar() {
  return (
    <TooltipProvider>
      <header className="pointer-events-none absolute inset-x-0 top-4 flex justify-center">
        <div className="pointer-events-auto flex items-center gap-1 rounded-full border bg-background/85 py-1.5 pr-1.5 pl-3 shadow-lg backdrop-blur-md">
          <Tooltip>
            <TooltipTrigger asChild>
              <div
                tabIndex={0}
                className="flex h-8 items-center gap-1.5 rounded-full pr-2 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Workflow className="size-4 text-primary" aria-hidden />
                <span>dep2</span>
              </div>
            </TooltipTrigger>
            <TooltipContent>dep2 v{version}</TooltipContent>
          </Tooltip>
          <EditDataButton />
          <SettingsButton />
          <ThemeToggle />
        </div>
      </header>
    </TooltipProvider>
  )
}
