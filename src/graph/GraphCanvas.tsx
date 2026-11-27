import { useRef } from 'react'
import { useCytoscape } from './useCytoscape'

export function GraphCanvas() {
  const container = useRef<HTMLDivElement>(null)
  const { largeLayoutPending } = useCytoscape(container)
  return (
    <>
      <div
        ref={container}
        className="absolute inset-0 h-full w-full [background-image:radial-gradient(var(--color-border)_1px,transparent_1px)] [background-size:22px_22px]"
      />
      {largeLayoutPending && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div
            role="status"
            className="flex items-center gap-2 rounded-full border bg-background/90 px-4 py-2 text-sm text-muted-foreground shadow-sm"
          >
            <span className="size-3 animate-spin rounded-full border-2 border-current border-t-transparent" />
            Laying out…
          </div>
        </div>
      )}
    </>
  )
}
