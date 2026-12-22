import type { Page } from '@playwright/test'
import { dispatchDrag, dropFiles } from './support/dropFile'
import { editor } from './support/editor'
import { expect, test, type App } from './support/fixtures'
import { injectedArtifact } from './support/inject'

const doc = (...names: string[]) =>
  JSON.stringify({ entities: names.map((name) => ({ name, dependencies: [] })) }, null, 2)

const ORIGINAL = doc('original')
const EDITED = doc('original', 'edited')
const OPENED = doc('opened')
const FILE = { name: 'opened.json', text: OPENED }

const nodeIds = async (app: App) => (await app.graph()).nodes.map((n) => n.id).sort()
const prompt = (page: Page) => page.getByRole('alertdialog', { name: 'Replace your Local edits?' })
const cue = (page: Page) => page.getByText('Drop a file to open it')

test.beforeEach(async ({ app }, info) => {
  await app.open(injectedArtifact(info, 'original.html', ORIGINAL))
})

test.afterEach(({ app }) => {
  expect(app.errors).toEqual([])
  expect(app.networkRequests).toEqual([])
})

test('dropping a file opens it, asking first when there are Local edits', async ({ app }) => {
  const { page } = app

  expect(await dropFiles(page, [FILE])).toBe(true)
  await expect.poll(() => nodeIds(app)).toEqual(['opened'])

  // Anywhere on the window, including the top bar.
  const topBar = page.getByRole('button', { name: 'File', exact: true })
  expect(await dropFiles(page, [{ name: 'edited.json', text: EDITED }], topBar)).toBe(true)
  await prompt(page).getByRole('button', { name: 'Cancel' }).click()
  await expect(prompt(page)).toBeHidden()
  expect(await nodeIds(app)).toEqual(['opened'])

  await dropFiles(page, [{ name: 'edited.json', text: EDITED }])
  await prompt(page).getByRole('button', { name: 'Replace' }).click()
  await expect.poll(() => nodeIds(app)).toEqual(['edited', 'original'])
})

test('a dropped file that is unsupported or invalid is handled as Open… does', async ({ app }) => {
  const { page } = app

  expect(await dropFiles(page, [{ name: 'notes.txt', text: 'Hello' }])).toBe(true)
  await expect(page.getByRole('alert')).toContainText("isn't a JSON or HTML file")

  const invalid = '{ "entities": [ }'
  expect(await dropFiles(page, [{ name: 'invalid.json', text: invalid }])).toBe(true)
  const edit = editor(page)
  await expect(edit.dialog).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(await edit.text()).toBe(invalid)
  expect(await nodeIds(app)).toEqual(['original'])
})

test('dropping several files says only one can be opened and changes nothing', async ({ app }) => {
  const { page } = app
  const other = { name: 'other.json', text: doc('other') }

  expect(await dropFiles(page, [FILE, other])).toBe(true)

  await expect(page.getByRole('alert')).toContainText('Only one file can be opened at a time')
  await expect(cue(page)).toHaveCount(0)
  expect(await nodeIds(app)).toEqual(['original'])

  await dropFiles(page, [FILE])
  await expect.poll(() => nodeIds(app)).toEqual(['opened'])
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('a cue shows while a file is over the window, until it leaves or is dropped', async ({
  app,
}) => {
  const { page } = app
  const main = page.getByRole('main')
  const payload = { files: [FILE] }
  await expect(cue(page)).toHaveCount(0)

  expect(await dispatchDrag(main, 'dragenter', payload)).toBe(true)
  await expect(cue(page)).toBeVisible()
  expect(await dispatchDrag(main, 'dragover', payload)).toBe(true)
  await dispatchDrag(main, 'dragleave', payload, { withinWindow: true })
  await expect(cue(page)).toBeVisible()

  // Browsers report a cancelled drag as leaving the window.
  await dispatchDrag(main, 'dragleave', payload)
  await expect(cue(page)).toHaveCount(0)

  await dispatchDrag(main, 'dragenter', payload)
  await expect(cue(page)).toBeVisible()
  await dispatchDrag(main, 'drop', payload)
  await expect(cue(page)).toHaveCount(0)
})

test('dragging text is left to the page and the JSON editor', async ({ app }) => {
  const { page } = app
  const payload = { text: ' ' }

  for (const type of ['dragenter', 'dragover', 'drop'] as const) {
    expect(await dispatchDrag(page.getByRole('main'), type, payload)).toBe(false)
  }
  await expect(cue(page)).toHaveCount(0)

  const edit = editor(page)
  await edit.open()
  await dispatchDrag(edit.dialog.locator('.cm-line').first(), 'drop', payload)
  await expect.poll(() => edit.text()).toHaveLength(ORIGINAL.length + 1)
  await expect(edit.dialog).toBeVisible()
})

/**
 * Expects a refused drop's message. Dismissing it with a real click also proves that nothing, such
 * as a dialog's overlay, covers it.
 */
async function expectRefusal(page: Page) {
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('Finish or cancel your edit first')
  await alert.getByRole('button', { name: 'Dismiss' }).click()
  await expect(alert).toHaveCount(0)
}

test('a drop on the open JSON editor is refused and leaves the draft alone', async ({ app }) => {
  const { page } = app
  const edit = editor(page)
  await edit.open()
  await edit.replaceText(EDITED)

  expect(await dropFiles(page, [FILE], edit.dialog.locator('.cm-line').first())).toBe(true)

  await expectRefusal(page)
  await expect(edit.dialog).toBeVisible()
  expect(await edit.text()).toBe(EDITED)
  await expect(prompt(page)).toHaveCount(0)
  await edit.apply.click()
  await expect.poll(() => nodeIds(app)).toEqual(['edited', 'original'])
})

test('a drop while an entity is being edited is refused and keeps the edit', async ({ app }) => {
  const { page } = app
  const card = page.getByRole('complementary', { name: 'Entity details' })
  const { x, y } = (await app.graph()).nodes[0]!.renderedPosition
  await page.mouse.move(x, y, { steps: 5 })
  await card.getByRole('button', { name: 'Edit' }).click()
  const description = card.getByRole('textbox', { name: 'Description' })
  await description.fill('Unsaved')

  // Several files too: the edit is what stands in the way first.
  expect(await dropFiles(page, [FILE, FILE], description)).toBe(true)
  await expectRefusal(page)
  await expect(description).toHaveValue('Unsaved')

  await card.getByRole('button', { name: 'Close card' }).click()
  const discard = page.getByRole('alertdialog', { name: 'Discard unsaved changes?' })
  await expect(discard).toBeVisible()
  await dropFiles(page, [FILE], discard)
  await expectRefusal(page)
  await discard.getByRole('button', { name: 'Keep editing' }).click()
  await expect(description).toHaveValue('Unsaved')
  expect(await nodeIds(app)).toEqual(['original'])

  await card.getByRole('button', { name: 'Cancel' }).click()
  await dropFiles(page, [FILE])
  await expect.poll(() => nodeIds(app)).toEqual(['opened'])
})

const DIALOGS: { name: string; open: (app: App) => Promise<void> }[] = [
  {
    name: 'Reset to original?',
    open: ({ page }) => page.getByRole('button', { name: 'Reset to original' }).click(),
  },
  {
    name: 'Clear browser data?',
    async open({ page }) {
      await page.getByRole('button', { name: 'Settings' }).click()
      await page.getByRole('button', { name: 'Clear browser data' }).click()
    },
  },
  {
    name: 'Delete entity?',
    async open(app) {
      const { x, y } = (await app.graph()).nodes[0]!.renderedPosition
      await app.page.mouse.click(x, y, { button: 'right' })
      await app.page.getByRole('menuitem', { name: 'Delete entity' }).click()
    },
  },
  {
    name: 'Replace your Local edits?',
    open: async ({ page }) => void (await dropFiles(page, [FILE])),
  },
]
for (const { name, open } of DIALOGS) {
  test(`a drop is refused while “${name}” is open`, async ({ app }) => {
    const { page } = app
    await app.apply(EDITED)
    await open(app)
    const dialog = page.getByRole('alertdialog', { name })
    await expect(dialog).toBeVisible()

    expect(await dropFiles(page, [{ name: 'other.json', text: doc('other') }], dialog)).toBe(true)

    await expectRefusal(page)
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).toHaveCount(0)
    expect(await nodeIds(app)).toEqual(['edited', 'original'])
  })
}
