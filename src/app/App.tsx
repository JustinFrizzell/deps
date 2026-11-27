import { CanvasControls } from '@/features/canvas-controls'
import { useApplyTheme } from '@/features/theme'
import { TopBar } from '@/features/top-bar'
import { GraphCanvas, GraphProvider } from '@/graph'

export function App() {
  useApplyTheme()
  return (
    <GraphProvider>
      <div className="fixed inset-0 overflow-hidden bg-background text-foreground">
        <main aria-label="Dependency graph" className="absolute inset-0">
          <GraphCanvas />
        </main>
        <TopBar />
        <CanvasControls />
      </div>
    </GraphProvider>
  )
}
