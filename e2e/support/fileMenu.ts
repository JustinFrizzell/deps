import fs from 'node:fs'
import { expect, type FileChooser, type Page } from '@playwright/test'

/** Drives the top bar's File menu the way a user does. */
export function fileMenu(page: Page) {
  const menu = page.getByRole('menu', { name: 'File' })
  const item = (name: string) => menu.getByRole('menuitem', { name })
  const button = page.getByRole('button', { name: 'File', exact: true })
  const open = async () => {
    await button.click()
    await expect(menu).toBeVisible()
  }
  return {
    button,
    menu,
    item,
    open,
    /** Opens the menu and chooses the item. */
    async choose(name: string) {
      await open()
      await item(name).click()
    },
  }
}

/** Runs `action` and returns the name and contents of the file it downloads. */
export async function downloadFrom(page: Page, action: () => Promise<void>) {
  const [download] = await Promise.all([page.waitForEvent('download'), action()])
  return {
    filename: download.suggestedFilename(),
    buffer: fs.readFileSync(await download.path()),
  }
}

/** Chooses `file`, a path or an in-memory file, through the File menu's Open… and its picker. */
export async function openFile(page: Page, file: Parameters<FileChooser['setFiles']>[0]) {
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    fileMenu(page).choose('Open…'),
  ])
  await chooser.setFiles(file)
}
