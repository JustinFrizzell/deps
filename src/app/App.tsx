import { CanvasControls, FocusStatus } from '@/features/canvas-controls'
import { ComparisonMessage, ComparisonStatus, IgnoreFileDrops } from '@/features/comparison'
import { CanvasContextMenu, DeleteEntityDialog, DetailCard } from '@/features/detail-card'
import { LocalEditsStatus } from '@/features/local-edits'
import { FileDropArea, ReplaceLocalEditsDialog } from '@/features/open-file'
import { useEscapeShortcut } from '@/features/selection'
import { StatusMessages } from '@/features/status-messages'
import { useApplyTheme } from '@/features/theme'
import { TopBar } from '@/features/top-bar'
import { GraphCanvas, GraphProvider } from '@/graph'
import { useAppStore } from '@/store'

export function App() {
  useApplyTheme()
  useEscapeShortcut()
  const isComparisonFile = useAppStore((s) => s.isComparisonFile)
  return (
    <GraphProvider>
      <div className="fixed inset-0 overflow-hidden bg-background text-foreground">
        <main aria-label="Dependency graph" className="absolute inset-0">
          {isComparisonFile ? (
            <GraphCanvas />
          ) : (
            <CanvasContextMenu>
              {(onContextTarget) => <GraphCanvas onContextTarget={onContextTarget} />}
            </CanvasContextMenu>
          )}
        </main>
        {/* Before the top bar, whose search results open over it. */}
        {isComparisonFile && (
          <>
            <ComparisonStatus />
            <ComparisonMessage />
          </>
        )}
        <TopBar />
        <CanvasControls />
        <FocusStatus />
        <DetailCard />
        <StatusMessages />
        {isComparisonFile ? (
          <IgnoreFileDrops />
        ) : (
          <>
            <DeleteEntityDialog />
            <ReplaceLocalEditsDialog />
            <LocalEditsStatus />
            <FileDropArea />
          </>
        )}
      </div>
    </GraphProvider>
  )
}
