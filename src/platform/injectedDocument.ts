// Matched with a regex so the bundle never contains the placeholder text itself: data owners
// replace its first occurrence in the file (see README).
const PLACEHOLDER = /^\/\*DEPS_DATA\*\/$/

// `<` escaped as `\u003c` (needed to keep `</script>` in the data from ending the block), but
// not an escaped backslash followed by `u003c`.
const ESCAPED_LESS_THAN = /(?<!\\)((?:\\\\)*)\\u003c/gi

/**
 * The Document injected into this file (or into `page`, another file's parsed HTML), or null if
 * the placeholder is untouched. `\u003c` escapes are shown as `<`, which means the same in JSON and
 * reads better in the editor.
 */
export function readInjectedDocument(page: Document = document): string | null {
  const text = page.getElementById('deps-document')?.textContent?.trim() ?? ''
  if (text === '' || PLACEHOLDER.test(text)) return null
  return text.replace(ESCAPED_LESS_THAN, '$1<')
}
