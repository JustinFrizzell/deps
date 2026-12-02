import { applyEdits, modify, type FormattingOptions } from 'jsonc-parser'

/** Matches the text's existing indentation, so edits look as if the user had typed them. */
function formattingOf(text: string): FormattingOptions {
  const indent = /^([ \t]+)\S/m.exec(text)?.[1]
  if (indent?.startsWith('\t')) return { insertSpaces: false, tabSize: 1, eol: '\n' }
  return { insertSpaces: true, tabSize: indent?.length ?? 2, eol: '\n' }
}

/**
 * Stateful jsonc-parser editor that preserves indentation and unrelated JSON while applying a
 * sequence of path mutations.
 */
export function createJsonPatcher(initialText: string) {
  let text = initialText
  const formattingOptions = formattingOf(initialText)
  return {
    edit(path: (string | number)[], value: unknown) {
      text = applyEdits(text, modify(text, path, value, { formattingOptions }))
    },
    text: () => text,
  }
}
