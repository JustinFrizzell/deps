import { CanvasControls, FocusStatus } from '@/features/canvas-controls'
import { CanvasContextMenu, DeleteEntityDialog, DetailCard } from '@/features/detail-card'
import { LocalEditsStatus } from '@/features/local-edits'
import { FileDropArea, ReplaceLocalEditsDialog } from '@/features/open-file'
import { useEscapeShortcut } from '@/features/selection'
import { StatusMessages } from '@/features/status-messages'
import { useApplyTheme } from '@/features/theme'
import { TopBar } from '@/features/top-bar'
import { GraphCanvas, GraphProvider } from '@/graph'

export function App() {
  useApplyTheme()
  useEscapeShortcut()
  return (
    <GraphProvider>
      <div className="fixed inset-0 overflow-hidden bg-background text-foreground">
        <main aria-label="Dependency graph" className="absolute inset-0">
          <CanvasContextMenu>
            {(onContextTarget) => <GraphCanvas onContextTarget={onContextTarget} />}
          </CanvasContextMenu>
        </main>
        <TopBar />
        <CanvasControls />
        <FocusStatus />
        <DetailCard />
        <DeleteEntityDialog />
        <ReplaceLocalEditsDialog />
        <StatusMessages />
        <LocalEditsStatus />
        <FileDropArea />
      </div>
    </GraphProvider>
  )
}
