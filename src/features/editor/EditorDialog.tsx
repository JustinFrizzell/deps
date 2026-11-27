import { Braces } from 'lucide-react'
import { useRef } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { hasErrors } from '@/domain'
import { useAppStore } from '@/store'
import { DiagnosticList } from './DiagnosticList'
import { JsonEditor, type JsonEditorHandle } from './JsonEditor'

/** The top bar's Edit data button and the modal editor it opens. */
export function EditDataButton() {
  const setEditorOpen = useAppStore((s) => s.setEditorOpen)
  return (
    <>
      <Button
        variant="ghost"
        size="sm"
        className="rounded-full"
        onClick={() => setEditorOpen(true)}
      >
        <Braces aria-hidden />
        Edit data
      </Button>
      <EditorDialog />
    </>
  )
}

function EditorDialog() {
  const open = useAppStore((s) => s.editorOpen)
  const setEditorOpen = useAppStore((s) => s.setEditorOpen)
  const draftText = useAppStore((s) => s.draftText)
  const draftDiagnostics = useAppStore((s) => s.draftDiagnostics)
  const draftOmittedDiagnostics = useAppStore((s) => s.draftOmittedDiagnostics)
  const jsonEditor = useRef<JsonEditorHandle>(null)
  const editDraft = useAppStore((s) => s.editDraft)
  const applyDraft = useAppStore((s) => s.applyDraft)
  const discardDraft = useAppStore((s) => s.discardDraft)

  const cancel = () => {
    discardDraft()
    setEditorOpen(false)
  }
  const apply = () => {
    if (applyDraft()) setEditorOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? setEditorOpen(true) : cancel())}>
      <DialogContent className="flex h-[82vh] flex-col sm:max-w-5xl">
        <DialogHeader>
          <DialogTitle>Edit data</DialogTitle>
          <DialogDescription>
            Paste or edit the document. Changes take effect when you apply.
          </DialogDescription>
        </DialogHeader>
        <JsonEditor
          aria-label="Document JSON"
          ref={jsonEditor}
          value={draftText}
          onChange={editDraft}
          diagnostics={draftDiagnostics}
          className="min-h-0 flex-1 overflow-hidden rounded-lg border"
        />
        <DiagnosticList
          text={draftText}
          diagnostics={draftDiagnostics}
          omitted={draftOmittedDiagnostics}
          onSelect={(diagnostic) => jsonEditor.current?.moveCursor(diagnostic.range.offset)}
        />
        <DialogFooter>
          <Button variant="outline" onClick={cancel}>
            Cancel
          </Button>
          <Button disabled={hasErrors(draftDiagnostics)} onClick={apply}>
            Apply
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
