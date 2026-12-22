// `<` escaped as `\u003c`, but not an escaped backslash followed by `u003c`.
const ESCAPED_LESS_THAN = /(?<!\\)((?:\\\\)*)\\u003c/gi

/** Escapes Document text for a script block, so `</script>` in the data can't end the block. */
export function escapeDocumentText(text: string): string {
  return text.replace(/</g, '\\u003c')
}

/**
 * Reverses `escapeDocumentText`. Any `\u003c` the Document already had is shown as `<` too, which
 * means the same in JSON and reads better in the editor.
 */
export function unescapeDocumentText(text: string): string {
  return text.replace(ESCAPED_LESS_THAN, '$1<')
}
