import { expect, type Page } from '@playwright/test'

/** Drives the Edit data dialog the way a user does. */
export function editor(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Edit data' })
  const content = dialog.locator('.cm-content')
  return {
    dialog,
    apply: dialog.getByRole('button', { name: 'Apply' }),
    cancel: dialog.getByRole('button', { name: 'Cancel' }),
    errors: dialog.getByRole('list', { name: 'Validation errors' }),
    /** The line number of the line holding the cursor. */
    cursorLine: () => dialog.locator('.cm-lineNumbers .cm-activeLineGutter'),
    async open() {
      await page.getByRole('button', { name: 'Edit data' }).click()
      await expect(dialog).toBeVisible()
    },
    /** The editor's text, as the user sees it. */
    async text() {
      return content.evaluate((element) =>
        [...element.querySelectorAll('.cm-line')].map((line) => line.textContent).join('\n'),
      )
    },
    /** Replaces the whole document, as if pasted. */
    async replaceText(text: string) {
      await content.click()
      await page.keyboard.press('ControlOrMeta+a')
      await page.keyboard.insertText(text)
    },
  }
}
