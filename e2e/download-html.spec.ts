import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import type { TestInfo } from '@playwright/test'
import { editor } from './support/editor'
import { downloadFrom, fileMenu } from './support/fileMenu'
import { expect, test, type App } from './support/fixtures'
import { injectedArtifact } from './support/inject'

const { version } = JSON.parse(
  fs.readFileSync(path.resolve(import.meta.dirname, '../package.json'), 'utf8'),
) as { version: string }

// Uneven formatting and text that breaks careless injection: a closing script tag, replacement
// patterns, a decoy block and a backslash before u003c.
const ORIGINAL = String.raw`{
    "owner":   "Zoë – データ",
  "entities": [
    {"name": "raw.orders", "dependencies": [], "description": "Ends a </script> $& $1 <!-- <script>"},
    { "name": "mart.orders", "dependencies": ["raw.orders"], "path": "C:\\u003cdir\\<b>" },
    { "name": "mart.billing", "dependencies": [], "note": "<script id=\"deps-document\">{}</script>" }
  ]
}`
const EDITED = ORIGINAL.replace('mart.billing', 'mart.invoices')
const EDITED_AGAIN = EDITED.replace('mart.invoices', 'mart.payments')
const INVALID = '{ "entities": [ { "name": " padded ", "dependencies": [] } ] }'

const downloadHtml = (app: App) =>
  downloadFrom(app.page, () => fileMenu(app.page).choose('Download as HTML viewer'))
const localEdits = (app: App) => app.page.getByRole('region', { name: 'Local edits' })
const nodeIds = async (app: App) => (await app.graph()).nodes.map((n) => n.id).sort()

/** Saves a downloaded viewer where its recipient would, and returns its file:// URL. */
function save(info: TestInfo, fileName: string, { buffer }: { buffer: Buffer }) {
  const file = info.outputPath(fileName)
  fs.writeFileSync(file, buffer)
  return pathToFileURL(file).href
}

/** Everything but the ID each downloaded copy gets, which is all that two may differ by. */
const withoutCopyId = (html: string) => html.replace(/ data-copy-id="[0-9a-f]{32}"/, '')

async function expectOriginal(app: App, text: string) {
  await expect(localEdits(app)).toHaveCount(0)
  const edit = editor(app.page)
  await edit.open()
  expect(await edit.text()).toBe(text)
  await edit.cancel.click()
  await expect(edit.dialog).toBeHidden()
}

test('a downloaded viewer opens with the applied Document as its original, again and again', async ({
  app,
}, info) => {
  // From a viewer with nothing injected, so its placeholder is untouched.
  await app.open()
  await app.apply(ORIGINAL)
  const first = await downloadHtml(app)
  expect(first.filename).toMatch(/^graph-\d{4}-\d{2}-\d{2}-\d{4}\.html$/)
  await expect(localEdits(app)).toBeVisible()

  await app.open(save(info, 'first.html', first))
  expect(await nodeIds(app)).toEqual(['mart.billing', 'mart.orders', 'raw.orders'])
  await expectOriginal(app, ORIGINAL)
  await expect(app.page.locator('meta[name="deps-version"]')).toHaveAttribute('content', version)

  await app.apply(EDITED)
  const second = await downloadHtml(app)
  await app.open(save(info, 'second.html', second))
  expect(await nodeIds(app)).toEqual(['mart.invoices', 'mart.orders', 'raw.orders'])
  await expectOriginal(app, EDITED)

  await app.apply(EDITED_AGAIN)
  const third = await downloadHtml(app)
  await app.open(save(info, 'third.html', third))
  expect(await nodeIds(app)).toEqual(['mart.orders', 'mart.payments', 'raw.orders'])
  await expectOriginal(app, EDITED_AGAIN)

  // Same-length Documents, so nothing else may have accumulated in the file.
  expect(third.buffer.length).toBe(second.buffer.length)
  expect(app.errors).toEqual([])
  expect(app.networkRequests).toEqual([])
})

test("a downloaded viewer doesn't show edits made later in the viewer it came from", async ({
  app,
}, info) => {
  await app.open()
  const first = save(info, 'first.html', await downloadHtml(app))
  await app.apply(EDITED)

  await app.open(first)
  await expect(localEdits(app)).toHaveCount(0)
  expect(await nodeIds(app)).not.toContain('mart.invoices')

  // Nor does a copy of the copy, while the copy itself keeps its own edits.
  const second = save(info, 'second.html', await downloadHtml(app))
  await app.apply(EDITED_AGAIN)
  await app.open(second)
  await expect(localEdits(app)).toHaveCount(0)
  expect(await nodeIds(app)).not.toContain('mart.payments')
  await app.open(first)
  await expect(localEdits(app)).toBeVisible()
  expect(await nodeIds(app)).toEqual(['mart.orders', 'mart.payments', 'raw.orders'])

  await app.open()
  await expect(localEdits(app)).toBeVisible()
  expect(await nodeIds(app)).toEqual(['mart.invoices', 'mart.orders', 'raw.orders'])
  expect(app.errors).toEqual([])
})

test('Reset to original in a downloaded viewer returns to the Document it was downloaded with', async ({
  app,
}, info) => {
  await app.open(injectedArtifact(info, 'original.html', ORIGINAL))
  await app.apply(EDITED)
  await app.open(save(info, 'downloaded.html', await downloadHtml(app)))
  await app.apply(EDITED_AGAIN)

  await localEdits(app).getByRole('button', { name: 'Reset to original' }).click()
  await app.page
    .getByRole('alertdialog', { name: 'Reset to original?' })
    .getByRole('button', { name: 'Reset' })
    .click()

  await expectOriginal(app, EDITED)
})

test('a downloaded viewer has the whole Document but none of the current view', async ({
  app,
}, info) => {
  await app.open(injectedArtifact(info, 'original.html', ORIGINAL))
  const { page } = app
  const untouched = await downloadHtml(app)
  await page.getByRole('button', { name: /switch to (light|dark) theme/i }).click()
  const node = (await app.graph()).nodes.find((n) => n.id === 'mart.orders')!
  await page.mouse.click(node.renderedPosition.x, node.renderedPosition.y)
  await page.getByRole('radio', { name: 'Upstream' }).click()
  await page.getByRole('button', { name: 'Focus', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Focus' })).toContainText('Focused · 2 of 3')

  const { buffer } = await downloadHtml(app)

  const html = buffer.toString('utf8')
  expect(withoutCopyId(html)).toBe(withoutCopyId(untouched.buffer.toString('utf8')))
  expect(html).toMatch(/^<!doctype html>\n<html lang="en">/i)
  expect(html).toContain('<div id="root"></div>')
  await app.open(save(info, 'downloaded.html', { buffer }))
  expect(await nodeIds(app)).toEqual(['mart.billing', 'mart.orders', 'raw.orders'])
})

test('Download as HTML viewer is disabled while the applied Document has Validation errors', async ({
  app,
}, info) => {
  await app.open(injectedArtifact(info, 'invalid.html', INVALID))
  await editor(app.page).cancel.click()

  const file = fileMenu(app.page)
  await file.open()

  await expect(file.item('Download as HTML viewer')).toBeDisabled()
})
