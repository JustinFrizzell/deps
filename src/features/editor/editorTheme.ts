import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { EditorView } from '@codemirror/view'
import { tags } from '@lezer/highlight'

// Plain CSS rules over the shadcn tokens, so the editor follows the light/dark class with no reconfiguring.
const theme = EditorView.theme({
  '&': {
    height: '100%',
    fontSize: '12px',
    color: 'var(--foreground)',
    backgroundColor: 'color-mix(in oklab, var(--muted) 40%, transparent)',
  },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    lineHeight: '1.6',
  },
  '.cm-content': { caretColor: 'var(--foreground)' },
  '.cm-cursor, .cm-dropCursor': { borderLeftColor: 'var(--foreground)' },
  '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground, ::selection':
    { backgroundColor: 'color-mix(in oklab, var(--ring) 35%, transparent)' },
  '.cm-activeLine': { backgroundColor: 'color-mix(in oklab, var(--muted) 70%, transparent)' },
  '.cm-gutters': {
    backgroundColor: 'transparent',
    color: 'var(--muted-foreground)',
    borderRight: '1px solid var(--border)',
  },
  '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--foreground)' },
  '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': {
    backgroundColor: 'color-mix(in oklab, var(--ring) 30%, transparent)',
  },
})

const highlighting = HighlightStyle.define([
  { tag: tags.propertyName, color: 'var(--foreground)', fontWeight: '600' },
  { tag: tags.string, color: 'var(--muted-foreground)' },
  { tag: [tags.number, tags.bool, tags.null], color: 'var(--foreground)', fontStyle: 'italic' },
  {
    tag: [tags.separator, tags.squareBracket, tags.brace],
    color: 'color-mix(in oklab, var(--muted-foreground) 70%, transparent)',
  },
  { tag: tags.invalid, color: 'var(--destructive)', textDecoration: 'underline wavy' },
])

export const editorTheme = [theme, syntaxHighlighting(highlighting)]
