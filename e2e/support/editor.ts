import { expect, type Page } from '@playwright/test'

/** Drives the Edit data dialog the way a user does. */
export function editor(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Edit data' })
  const content = dialog.locator('.cm-content')
  return {
    dialog,
    apply: dialog.getByRole('button', { name: 'Apply' }),
    cancel: dialog.getByRole('button', { name: 'Cancel' }),
    /** Validation errors and Warnings. */
    problems: dialog.getByRole('list', { name: 'Problems' }),
    /** The line number of the line holding the cursor. */
    cursorLine: () => dialog.locator('.cm-lineNumbers .cm-activeLineGutter'),
    async open() {
      await page.getByRole('button', { name: 'Edit data' }).click()
      await expect(dialog).toBeVisible()
    },
    /**
     * The editor's whole text. CodeMirror only renders lines near the viewport, so read the
     * document from the view (found the way EditorView.findFromDOM does) rather than the DOM.
     */
    async text() {
      return content.evaluate((element) => {
        type Tile = { root?: { view?: { state: { doc: { toString(): string } } } } }
        const view = (element as Element & { cmTile?: Tile }).cmTile?.root?.view
        if (!view) throw new Error('No CodeMirror view on .cm-content')
        return view.state.doc.toString()
      })
    },
    /** Replaces the whole document, as if pasted. */
    async replaceText(text: string) {
      await content.click()
      await page.keyboard.press('ControlOrMeta+a')
      await page.keyboard.insertText(text)
    },
  }
}
