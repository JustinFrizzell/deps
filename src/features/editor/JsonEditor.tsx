import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { json } from '@codemirror/lang-json'
import { bracketMatching, foldGutter, foldKeymap, indentOnInput } from '@codemirror/language'
import { setDiagnostics } from '@codemirror/lint'
import { EditorSelection, EditorState } from '@codemirror/state'
import {
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  keymap,
  lineNumbers,
} from '@codemirror/view'
import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import type { Diagnostic } from '@/domain'
import { editorTheme } from './editorTheme'

export interface JsonEditorHandle {
  /** Focuses the editor with the cursor at `offset`, scrolled into view. */
  moveCursor(offset: number): void
}

export interface JsonEditorProps {
  value: string
  onChange(value: string): void
  /** Diagnostics for `value`, underlined in the text. */
  diagnostics?: Diagnostic[]
  ref?: Ref<JsonEditorHandle>
  className?: string
  'aria-label'?: string
}

/**
 * A CodeMirror 6 JSON editor. It owns its text while mounted; when `value` changes from
 * outside (for example a settings patch), the new value replaces the editor's text.
 */
export function JsonEditor({
  value,
  onChange,
  diagnostics = NO_DIAGNOSTICS,
  ref,
  className,
  ...props
}: JsonEditorProps) {
  const container = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const onChangeRef = useRef(onChange)
  const ariaLabel = props['aria-label']

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  useEffect(() => {
    const instance = new EditorView({
      parent: container.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          foldGutter(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          drawSelection(),
          history(),
          indentOnInput(),
          bracketMatching(),
          keymap.of([...defaultKeymap, ...historyKeymap, ...foldKeymap, indentWithTab]),
          json(),
          editorTheme,
          EditorView.contentAttributes.of(ariaLabel ? { 'aria-label': ariaLabel } : {}),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onChangeRef.current(update.state.doc.toString())
          }),
        ],
      }),
    })
    view.current = instance
    instance.focus()
    return () => {
      instance.destroy()
      view.current = null
    }
    // The view is created once; later `value` changes are synced below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ariaLabel])

  useEffect(() => {
    const instance = view.current
    if (!instance || instance.state.doc.toString() === value) return
    instance.dispatch({ changes: { from: 0, to: instance.state.doc.length, insert: value } })
  }, [value])

  useEffect(() => {
    // Deferred, because a transaction dispatched while the browser is still delivering an
    // input (Firefox's select-all-and-type) can make CodeMirror drop the typed text.
    const timer = setTimeout(() => {
      const instance = view.current
      // Diagnostics for older text, when typing outpaces rendering, are skipped.
      if (!instance || instance.state.doc.toString() !== value) return
      const length = instance.state.doc.length
      instance.dispatch(
        setDiagnostics(
          instance.state,
          diagnostics.map(({ severity, message, range }) => ({
            severity,
            message,
            from: Math.min(range.offset, length),
            to: Math.min(range.offset + range.length, length),
          })),
        ),
      )
    })
    return () => clearTimeout(timer)
  }, [value, diagnostics])

  useImperativeHandle(
    ref,
    () => ({
      moveCursor(offset) {
        const instance = view.current
        if (!instance) return
        const position = Math.min(offset, instance.state.doc.length)
        instance.dispatch({
          selection: EditorSelection.cursor(position),
          effects: EditorView.scrollIntoView(position, { y: 'center' }),
        })
        instance.focus()
      },
    }),
    [],
  )

  return <div ref={container} className={className} />
}

const NO_DIAGNOSTICS: Diagnostic[] = []
