import { Workflow } from 'lucide-react'
import { EditDataButton } from '@/features/editor'

export function TopBar() {
  return (
    <header className="pointer-events-none absolute inset-x-0 top-4 flex justify-center">
      <div className="pointer-events-auto flex items-center gap-1 rounded-full border bg-background/85 py-1.5 pr-1.5 pl-3 shadow-lg backdrop-blur-md">
        <div className="flex h-8 items-center gap-1.5 pr-2 text-sm font-semibold">
          <Workflow className="size-4 text-primary" aria-hidden />
          <span>dep2</span>
        </div>
        <EditDataButton />
      </div>
    </header>
  )
}
