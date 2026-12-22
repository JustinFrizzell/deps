import type { Page } from '@playwright/test'
import { editor } from './support/editor'
import { expect, test, type App } from './support/fixtures'
import { injectedArtifact } from './support/inject'

const doc = (...names: string[]) =>
  JSON.stringify({ entities: names.map((name) => ({ name, dependencies: [] })) }, null, 2)

const ORIGINAL = doc('original')
const FIRST_EDIT = doc('original', 'first_edit')
const SECOND_EDIT = doc('original', 'second_edit')
const THIRD_EDIT = doc('original', 'third_edit')

const nodeIds = async (app: App) => (await app.graph()).nodes.map((n) => n.id).sort()
const localEdits = (page: Page) => page.getByRole('region', { name: 'Local edits' })
const warning = (page: Page) =>
  page.getByRole('alert').filter({
    hasText: "Your latest edits couldn't be saved in this browser. Download a copy to keep them.",
  })

declare global {
  interface Window {
    __storageFull?: boolean
  }
}

/** While full, every write throws the browser's quota error. A reload starts with space again. */
const setStorageFull = (page: Page, full: boolean) =>
  page.evaluate((value) => void (window.__storageFull = value), full)

async function hover(app: App, id: string) {
  const { x, y } = (await app.graph()).nodes.find((n) => n.id === id)!.renderedPosition
  await app.page.mouse.move(x, y)
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const { setItem } = Storage.prototype
    Storage.prototype.setItem = function (key, value) {
      if (window.__storageFull) throw new DOMException('Full.', 'QuotaExceededError')
      setItem.call(this, key, value)
    }
  })
})

test('a failed save warns, keeps the page working, and a reload shows the Original document', async ({
  app,
}, info) => {
  const { page } = app
  const url = injectedArtifact(info, 'original.html', ORIGINAL)
  await app.open(url)
  await app.apply(FIRST_EDIT)
  await expect(warning(page)).toHaveCount(0)

  await setStorageFull(page, true)
  const edit = editor(page)
  await edit.open()
  await edit.replaceText(SECOND_EDIT)
  await edit.apply.click()

  await expect(warning(page)).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(1)
  await expect.poll(() => nodeIds(app)).toEqual(['original', 'second_edit'])
  await expect(localEdits(page)).toBeVisible()

  await app.open(url)
  expect(await nodeIds(app)).toEqual(['original'])
  await expect(localEdits(page)).toHaveCount(0)
  await expect(warning(page)).toHaveCount(0)
  expect(app.errors).toEqual([])
  expect(app.networkRequests).toEqual([])
})

test('a failed save leaves the Local edits of other files alone', async ({ app }, info) => {
  const { page } = app
  const other = injectedArtifact(info, 'other.html', doc('other'))
  await app.open(other)
  await app.apply(doc('other', 'other_edit'))
  await app.open(injectedArtifact(info, 'original.html', ORIGINAL))
  await setStorageFull(page, true)

  await app.apply(FIRST_EDIT)
  await expect(warning(page)).toBeVisible()

  await app.open(other)
  expect(await nodeIds(app)).toEqual(['other', 'other_edit'])
})

test('Settings that cannot be saved warn too', async ({ app }) => {
  const { page } = app
  await app.open()
  await setStorageFull(page, true)

  await page.getByRole('button', { name: 'Settings' }).click()
  await page.getByRole('switch', { name: 'Rule 4 enabled' }).click()

  await expect(warning(page)).toBeVisible()
})

test('saving and deleting an entity warn when they cannot be saved', async ({ app }, info) => {
  const { page } = app
  const card = page.getByRole('complementary', { name: 'Entity details' })
  await app.open(injectedArtifact(info, 'original.html', FIRST_EDIT))
  await setStorageFull(page, true)

  await hover(app, 'first_edit')
  await card.getByRole('button', { name: 'Edit entity' }).click()
  await card.getByLabel('Description').fill('Changed')
  await card.getByRole('button', { name: 'Save' }).click()
  await expect(warning(page)).toBeVisible()
  await warning(page).getByRole('button', { name: 'Dismiss' }).click()
  await expect(warning(page)).toHaveCount(0)

  await card.getByRole('button', { name: 'Edit entity' }).click()
  await card.getByRole('button', { name: 'Delete entity' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete entity' }).click()
  await expect(warning(page)).toBeVisible()
  await expect.poll(() => nodeIds(app)).toEqual(['original'])
})

test('the warning goes away once a later save succeeds, and that save survives a reload', async ({
  app,
}, info) => {
  const { page } = app
  const url = injectedArtifact(info, 'original.html', ORIGINAL)
  await app.open(url)
  await setStorageFull(page, true)
  await app.apply(FIRST_EDIT)
  await expect(warning(page)).toBeVisible()

  await setStorageFull(page, false)
  await app.apply(SECOND_EDIT)

  await expect(warning(page)).toHaveCount(0)
  await app.open(url)
  expect(await nodeIds(app)).toEqual(['original', 'second_edit'])
})

test('the warning goes away on Reset to original', async ({ app }, info) => {
  const { page } = app
  await app.open(injectedArtifact(info, 'original.html', ORIGINAL))
  await setStorageFull(page, true)
  await app.apply(FIRST_EDIT)
  await expect(warning(page)).toBeVisible()

  await localEdits(page).getByRole('button', { name: 'Reset to original' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Reset' }).click()

  await expect(warning(page)).toHaveCount(0)
  await expect.poll(() => nodeIds(app)).toEqual(['original'])
})

test('a dismissed warning shows again when a later save fails', async ({ app }, info) => {
  const { page } = app
  await app.open(injectedArtifact(info, 'original.html', ORIGINAL))
  await setStorageFull(page, true)
  await app.apply(FIRST_EDIT)
  await warning(page).getByRole('button', { name: 'Dismiss' }).click()
  await expect(warning(page)).toHaveCount(0)

  await app.apply(THIRD_EDIT)

  await expect(warning(page)).toBeVisible()
})
