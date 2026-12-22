import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Page } from '@playwright/test'
import { ARTIFACT_PATH } from './support/artifact'
import { dropFiles } from './support/dropFile'
import { editor } from './support/editor'
import { downloadFrom, fileMenu, openFile } from './support/fileMenu'
import { expect, test, type App } from './support/fixtures'
import { injectedArtifact } from './support/inject'

declare global {
  interface Window {
    __finishRead?: () => void
  }
}

const doc = (...entities: [string, string[]][]) =>
  JSON.stringify(
    { entities: entities.map(([name, dependencies]) => ({ name, dependencies })) },
    null,
    2,
  )

const ORIGINAL = doc(['src.customers', []], ['mart.customers', ['src.customers']])
const EDITED = doc(['src.customers', []])
const OPENED = `${doc(['files.budget', []], ['report.budget', ['files.budget']])}\n`

const file = (name: string, text: string) => ({
  name,
  mimeType: 'application/octet-stream',
  buffer: Buffer.from(text),
})
const nodeIds = async (app: App) => (await app.graph()).nodes.map((n) => n.id).sort()
const localEdits = (page: Page) => page.getByRole('region', { name: 'Local edits' })

test('opening a JSON file keeps it as Local edits of the same Original document', async ({
  app,
}, info) => {
  const url = injectedArtifact(info, 'original.html', ORIGINAL)
  await app.open(url)
  const { page } = app

  await openFile(page, file('budget.JSON', OPENED))

  await expect.poll(() => nodeIds(app)).toEqual(['files.budget', 'report.budget'])
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  await expect(localEdits(page)).toBeVisible()

  await app.open(url)
  expect(await nodeIds(app)).toEqual(['files.budget', 'report.budget'])
  const edit = editor(page)
  await edit.open()
  expect(await edit.text()).toBe(OPENED)
  await edit.cancel.click()

  await localEdits(page).getByRole('button', { name: 'Reset to original' }).click()
  await page.getByRole('alertdialog').getByRole('button', { name: 'Reset' }).click()
  await expect.poll(() => nodeIds(app)).toEqual(['mart.customers', 'src.customers'])
  await expect(localEdits(page)).toHaveCount(0)
  expect(app.errors).toEqual([])
  expect(app.networkRequests).toEqual([])
})

test('Open… shows the file picker from the keyboard', async ({ app }) => {
  await app.open()
  const { page } = app
  await fileMenu(page).button.focus()
  await page.keyboard.press('Enter')
  await expect(fileMenu(page).item('Open…')).toBeFocused()

  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    page.keyboard.press('Enter'),
  ])

  expect(chooser.isMultiple()).toBe(false)
})

test('with Local edits, opening asks before replacing them', async ({ app }, info) => {
  await app.open(injectedArtifact(info, 'original.html', ORIGINAL))
  await app.apply(EDITED)
  const { page } = app
  const prompt = page.getByRole('alertdialog', { name: 'Replace your Local edits?' })

  await openFile(page, file('budget.json', OPENED))
  await prompt.getByRole('button', { name: 'Cancel' }).click()
  await expect(prompt).toBeHidden()
  expect(await nodeIds(app)).toEqual(['src.customers'])
  const edit = editor(page)
  await edit.open()
  expect(await edit.text()).toBe(EDITED)
  await edit.cancel.click()

  // The same file again.
  await openFile(page, file('budget.json', OPENED))
  await prompt.getByRole('button', { name: 'Replace' }).click()
  await expect(prompt).toBeHidden()
  await expect.poll(() => nodeIds(app)).toEqual(['files.budget', 'report.budget'])
  expect(app.errors).toEqual([])
})

test('a file with Validation errors opens in the editor, changing nothing until applied', async ({
  app,
}, info) => {
  await app.open(injectedArtifact(info, 'original.html', ORIGINAL))
  await app.apply(EDITED)
  const { page } = app
  const invalid = OPENED.replace('"files.budget"', '" files.budget"')

  await openFile(page, file('invalid.json', invalid))

  const edit = editor(page)
  await expect(edit.dialog).toBeVisible()
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  await expect(edit.problems).toContainText('whitespace')
  await expect(edit.apply).toBeDisabled()
  expect(await edit.text()).toBe(invalid)
  expect(await nodeIds(app)).toEqual(['src.customers'])
  await edit.cancel.click()
  await edit.open()
  expect(await edit.text()).toBe(EDITED)
})

test('fixing a file with Validation errors in the editor is an ordinary Apply', async ({
  app,
}, info) => {
  await app.open(injectedArtifact(info, 'original.html', ORIGINAL))
  await app.apply(EDITED)
  const { page } = app
  const search = page.getByRole('searchbox', { name: 'Search entities' })
  await search.fill('budget')
  await openFile(page, file('invalid.json', '{ "entities": [ }'))

  const edit = editor(page)
  await expect(edit.apply).toBeDisabled()
  await edit.replaceText(OPENED)
  await edit.apply.click()
  await expect(edit.dialog).toBeHidden()
  await expect.poll(() => nodeIds(app)).toEqual(['files.budget', 'report.budget'])
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  await expect(search).toHaveValue('budget')
})

test('opening a file starts with a clean view, even for entities that are still there', async ({
  app,
}, info) => {
  await app.open(injectedArtifact(info, 'original.html', ORIGINAL))
  const { page } = app
  const card = page.getByRole('complementary', { name: 'Entity details' })
  const search = page.getByRole('searchbox', { name: 'Search entities' })
  const focus = page.getByRole('region', { name: 'Focus' })
  const upstream = page.getByRole('radio', { name: 'Upstream' })
  const node = (await app.graph()).nodes.find((n) => n.id === 'src.customers')!
  await page.mouse.click(node.renderedPosition.x, node.renderedPosition.y)
  await upstream.click()
  await page.getByRole('button', { name: 'Focus', exact: true }).click()
  await expect(focus).toBeVisible()
  await search.fill('customers')
  await expect(card).toBeVisible()

  await openFile(page, file('more.json', doc(['src.customers', []], ['src.orders', []])))

  await expect.poll(() => nodeIds(app)).toEqual(['src.customers', 'src.orders'])
  await expect(focus).toHaveCount(0)
  await expect(card).toHaveCount(0)
  await expect(search).toHaveValue('')
  await expect(upstream).toBeDisabled()
  const { nodes } = await app.graph()
  expect(nodes.map((n) => n.outlineWidth)).toEqual([0, 0])
})

test('opening a file fits the graph, even when it is the one already shown', async ({
  app,
}, info) => {
  await app.open(injectedArtifact(info, 'original.html', ORIGINAL))
  const { page } = app
  const fitted = (await app.graph()).zoom
  await page.getByRole('button', { name: 'Zoom out' }).click()
  await expect.poll(async () => (await app.graph()).zoom).toBeLessThan(fitted * 0.9)

  await openFile(page, file('same.json', ORIGINAL))

  await expect.poll(async () => (await app.graph()).zoom).toBeCloseTo(fitted, 5)
  await expect(localEdits(page)).toHaveCount(0)
})

test('opening a viewer HTML file uses only its injected Document and runs none of its scripts', async ({
  app,
}, info) => {
  await app.open(injectedArtifact(info, 'original.html', ORIGINAL))
  const { page } = app
  const text = doc(['files.budget', []]).replace(
    '"dependencies"',
    '"description": "Ends a </script> block", "dependencies"',
  )
  const sent = fs
    .readFileSync(fileURLToPath(injectedArtifact(info, 'sent.html', text)), 'utf8')
    .replace(
      '<body>',
      () => `<body>
        <script>window.ranFromFile = true</script>
        <img src="data:," onerror="window.ranFromFile = true">
        <script>{ "entities": [] }</script>`,
    )

  await openFile(page, file('sent.HTM', sent))

  await expect.poll(() => nodeIds(app)).toEqual(['files.budget'])
  const edit = editor(page)
  await edit.open()
  expect(await edit.text()).toBe(text)
  expect(await page.evaluate(() => 'ranFromFile' in window)).toBe(false)
  expect(app.errors).toEqual([])
  expect(app.networkRequests).toEqual([])
})

test('a file from Download as HTML viewer can be opened', async ({ app }, info) => {
  const text = String.raw`{ "entities": [
    {"name": "raw.orders", "dependencies": [], "description": "Ends a </script> $& <!-- <script>"},
    {"name": "mart.orders", "dependencies": ["raw.orders"], "path": "C:\\u003cdir" }
  ] }`
  const { page } = app
  await app.open(injectedArtifact(info, 'sender.html', text))
  const { filename, buffer } = await downloadFrom(page, () =>
    fileMenu(page).choose('Download as HTML viewer'),
  )
  await app.open(injectedArtifact(info, 'recipient.html', ORIGINAL))

  await openFile(page, { name: filename, mimeType: 'text/html', buffer })

  await expect.poll(() => nodeIds(app)).toEqual(['mart.orders', 'raw.orders'])
  const edit = editor(page)
  await edit.open()
  expect(await edit.text()).toBe(text)
  expect(app.errors).toEqual([])
})

async function startEdit(app: App) {
  const { page } = app
  const card = page.getByRole('complementary', { name: 'Entity details' })
  const { x, y } = (await app.graph()).nodes[0]!.renderedPosition
  await page.mouse.move(x, y, { steps: 5 })
  await card.getByRole('button', { name: 'Edit' }).click()
  const description = card.getByRole('textbox', { name: 'Description' })
  await description.fill('Unsaved')
  return { description, cancel: card.getByRole('button', { name: 'Cancel' }) }
}

test('Open… while an entity is being edited is refused and keeps the edit', async ({
  app,
}, info) => {
  await app.open(injectedArtifact(info, 'original.html', ORIGINAL))
  const { page } = app
  const alert = page.getByRole('alert')
  const { description, cancel } = await startEdit(app)
  let pickers = 0
  page.on('filechooser', () => pickers++)

  await fileMenu(page).choose('Open…')

  await expect(alert).toContainText('Finish or cancel your edit first')
  await expect(description).toHaveValue('Unsaved')
  expect(pickers).toBe(0)

  await cancel.click()
  await openFile(page, file('budget.json', OPENED))
  await expect.poll(() => nodeIds(app)).toEqual(['files.budget', 'report.budget'])
  await expect(alert).toHaveCount(0)
  expect(app.errors).toEqual([])
})

/** Makes the next file read wait until the returned function is called. */
async function holdNextRead(page: Page) {
  await page.evaluate(() => {
    const read = Blob.prototype.text
    Blob.prototype.text = async function () {
      Blob.prototype.text = read
      await new Promise<void>((resolve) => (window.__finishRead = resolve))
      return read.call(this)
    }
  })
  return () => page.evaluate(() => window.__finishRead!())
}

const WAYS_TO_OPEN: { way: string; open: (page: Page, name: string, text: string) => unknown }[] = [
  { way: 'chosen', open: (page, name, text) => openFile(page, file(name, text)) },
  { way: 'dropped', open: (page, name, text) => dropFiles(page, [{ name, text }]) },
]
for (const { way, open } of WAYS_TO_OPEN) {
  test(`an entity edit started while a ${way} file loads is kept`, async ({ app }, info) => {
    await app.open(injectedArtifact(info, 'original.html', ORIGINAL))
    const { page } = app
    const finishRead = await holdNextRead(page)

    await open(page, 'budget.json', OPENED)
    const { description } = await startEdit(app)
    await finishRead()

    await expect(page.getByRole('alert')).toContainText('Finish or cancel your edit first')
    await expect(description).toHaveValue('Unsaved')
    expect(await nodeIds(app)).toEqual(['mart.customers', 'src.customers'])
  })

  test(`a draft started while a ${way} file loads is kept`, async ({ app }, info) => {
    await app.open(injectedArtifact(info, 'original.html', ORIGINAL))
    const { page } = app
    const finishRead = await holdNextRead(page)

    // With Validation errors, which would otherwise replace the draft.
    await open(page, 'invalid.json', '{ "entities": [ }')
    const edit = editor(page)
    await edit.open()
    await edit.replaceText(EDITED)
    await finishRead()

    await expect(page.getByRole('alert')).toContainText('Finish or cancel your edit first')
    expect(await edit.text()).toBe(EDITED)
  })
}

const UNUSABLE = [
  { what: 'an unsupported file type', opened: file('notes.json.txt', OPENED), message: /JSON/ },
  {
    what: 'an HTML file with no deps-document block',
    opened: file('page.html', `<p>Hello</p><script>${OPENED}</script>`),
    message: /injected Document/,
  },
  { what: 'an untouched viewer', opened: ARTIFACT_PATH, message: /injected Document/ },
]
for (const { what, opened, message } of UNUSABLE) {
  test(`${what} shows a dismissible message and changes nothing`, async ({ app }, info) => {
    await app.open(injectedArtifact(info, 'original.html', ORIGINAL))
    await app.apply(EDITED)
    const { page } = app
    const alert = page.getByRole('alert')

    await openFile(page, opened)

    await expect(alert).toContainText(message)
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
    await expect(editor(page).dialog).toHaveCount(0)
    expect(await nodeIds(app)).toEqual(['src.customers'])
    await alert.getByRole('button', { name: 'Dismiss' }).click()
    await expect(alert).toHaveCount(0)
    expect(app.errors).toEqual([])
  })
}

test('a file that cannot be read shows a message, which goes once a file opens', async ({
  app,
}, info) => {
  await app.open(injectedArtifact(info, 'original.html', ORIGINAL))
  const { page } = app
  await page.evaluate(() => {
    const read = Blob.prototype.text
    Blob.prototype.text = () => {
      Blob.prototype.text = read
      return Promise.reject(new DOMException('Not readable', 'NotReadableError'))
    }
  })

  await openFile(page, file('budget.json', OPENED))
  await expect(page.getByRole('alert')).toContainText("couldn't be read")
  expect(await nodeIds(app)).toEqual(['mart.customers', 'src.customers'])

  await openFile(page, file('budget.json', OPENED))
  await expect.poll(() => nodeIds(app)).toEqual(['files.budget', 'report.budget'])
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect(app.errors).toEqual([])
})
