import { TriangleAlert } from 'lucide-react'
import { useEffect, useId, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { hasErrors } from '@/domain'
import { DiagnosticList } from '@/features/editor'
import { cn } from '@/lib/utils'
import { selectShownComparison, useAppStore } from '@/store'
import { FULL_GRAPH_BUTTON_ID, STRUCTURE_ONLY_SWITCH_ID } from './controlIds'
import { changesText, fullGraphText } from './wording'

/** How long the live region is on the page before its first message, so that it is announced. */
const ANNOUNCE_DELAY = 100

interface Message {
  title: string
  text: string
  /** The versions couldn't be compared. */
  warning?: true
  /** There is a graph, so the message goes where the Comparison panel would, not over it. */
  besideGraph?: true
  /** What the reviewer can do or read next. Not announced with the rest. */
  more?: ReactNode
}

/** `control` is the one in the Comparison panel to focus, as this button goes when it is used. */
function ActionButton(props: { control: string; onClick: () => void; children: ReactNode }) {
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => {
        document.getElementById(props.control)?.focus()
        props.onClick()
      }}
    >
      {props.children}
    </Button>
  )
}

function AfterProblems() {
  const text = useAppStore((s) => s.appliedText)
  const diagnostics = useAppStore((s) => s.diagnostics)
  const omitted = useAppStore((s) => s.omittedDiagnostics)
  return (
    <DiagnosticList
      text={text}
      diagnostics={diagnostics}
      omitted={omitted}
      className="max-h-96 min-h-0 w-full"
    />
  )
}

function useMessage(): Message | null {
  const comparison = useAppStore((s) => s.comparison)
  const shown = useAppStore(selectShownComparison)
  const graph = useAppStore((s) => s.graph)
  const fullGraph = useAppStore((s) => s.fullGraph)
  const beforeHasErrors = useAppStore((s) => s.beforeHasErrors)
  const afterIsMissing = useAppStore((s) => s.afterIsMissing)
  const afterHasErrors = useAppStore((s) => hasErrors(s.diagnostics))
  const setFullGraph = useAppStore((s) => s.setFullGraph)
  const setStructureOnly = useAppStore((s) => s.setStructureOnly)

  if (comparison === null || shown === null) {
    const title = "The versions couldn't be compared"
    if (!afterHasErrors) {
      return {
        title,
        text: `The “before” version has Validation errors. ${fullGraphText(graph)}`,
        warning: true,
        besideGraph: true,
      }
    }
    if (afterIsMissing) {
      return {
        title,
        text: 'The “after” version is missing from this file, so there is no graph.',
        warning: true,
      }
    }
    return {
      title,
      text: beforeHasErrors
        ? 'Both versions have Validation errors, so there is no graph. The “after” version has these:'
        : 'The “after” version has Validation errors, so there is no graph:',
      warning: true,
      more: <AfterProblems />,
    }
  }
  if (fullGraph || shown.changeCount > 0) return null
  const hidden = comparison.changeCount
  if (hidden > 0) {
    return {
      title: 'No structural Changes',
      text: `${changesText(hidden)} ${hidden === 1 ? 'is' : 'are'} hidden by Structure only.`,
      more: (
        <ActionButton control={STRUCTURE_ONLY_SWITCH_ID} onClick={() => setStructureOnly(false)}>
          Turn off Structure only
        </ActionButton>
      ),
    }
  }
  if (comparison.after.graph.entities.length === 0) {
    return { title: 'No Changes', text: 'Neither version has any entities.' }
  }
  return {
    title: 'No Changes',
    text: 'Both versions have the same entities, dependencies and properties.',
    more: (
      <ActionButton control={FULL_GRAPH_BUTTON_ID} onClick={() => setFullGraph(true)}>
        Show the full graph
      </ActionButton>
    ),
  }
}

/** Says why there is nothing to draw, or why nothing is marked. */
export function ComparisonMessage() {
  const message = useMessage()
  const titleId = useId()
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const timeout = setTimeout(() => setReady(true), ANNOUNCE_DELAY)
    return () => clearTimeout(timeout)
  }, [])
  const current = ready ? message : null
  return (
    <div
      className={cn(
        'pointer-events-none absolute',
        current?.besideGraph
          ? 'top-20 left-4 w-64'
          : 'inset-x-4 top-20 bottom-4 flex items-center justify-center',
      )}
    >
      <section
        aria-labelledby={current ? titleId : undefined}
        className={cn(
          current &&
            'pointer-events-auto flex max-h-full flex-col gap-3 rounded-2xl border bg-background/85 shadow-lg backdrop-blur-md',
          current?.besideGraph ? 'px-4 py-3 text-xs' : 'max-w-xl px-6 py-5 text-sm',
          !current?.warning && 'items-center text-center',
        )}
      >
        {/* Always here, as screen readers only announce what is added to an existing live region. */}
        <div role="status">
          {current && (
            <>
              <h2
                id={titleId}
                className={cn(
                  'flex items-start gap-2 font-semibold',
                  current.besideGraph ? 'text-sm' : 'text-base',
                  !current.warning && 'justify-center',
                )}
              >
                {current.warning && (
                  <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
                )}
                {current.title}
              </h2>
              <p className="mt-1 text-muted-foreground">{current.text}</p>
            </>
          )}
        </div>
        {current?.more}
      </section>
    </div>
  )
}
