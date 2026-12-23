import { Workflow } from 'lucide-react'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { Separator } from '@/components/ui/separator'
import { EditDataButton } from '@/features/editor'
import { FileMenu } from '@/features/file-menu'
import { SearchBox } from '@/features/search'
import { SettingsButton } from '@/features/settings'
import { ThemeToggle } from '@/features/theme'
import { useAppStore } from '@/store'

// Injected at build time by vite.config.ts from the package manifest.
const version = document.querySelector<HTMLMetaElement>('meta[name="deps-version"]')?.content

export function TopBar() {
  const readOnly = useAppStore((s) => s.isComparisonFile)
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
                <span>deps</span>
              </div>
            </TooltipTrigger>
            <TooltipContent>deps v{version}</TooltipContent>
          </Tooltip>
          <SearchBox />
          <Separator orientation="vertical" className="mx-1 h-5" />
          {!readOnly && (
            <>
              <EditDataButton />
              <SettingsButton />
              <FileMenu />
            </>
          )}
          <ThemeToggle />
        </div>
      </header>
    </TooltipProvider>
  )
}
