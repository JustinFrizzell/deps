import fs from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Page, TestInfo } from '@playwright/test'
import { dropFiles } from './support/dropFile'
import { editor } from './support/editor'
import { downloadFrom, fileMenu, openFile } from './support/fileMenu'
import { expect, test, type App } from './support/fixtures'
import { comparisonArtifact } from './support/inject'
import { localEdits, nodeIds } from './support/queries'

// Uneven formatting, an unknown property, non-ASCII text, and text that breaks careless injection.
// The removed and added entities have different links, or they would be a likely rename.
const BEFORE = String.raw`{ "entities": [
    {"name": "raw.orders", "dependencies": [] },
  {"name": "</script><b>$&", "dependencies": [], "note": "/*DEPS_DATA*/ <!-- <script>"}
] }`
const AFTER = String.raw`{
    "owner":   "Zoë – データ",
  "entities": [
    {"name": "raw.orders", "dependencies": [] },
    { "name": "mart.</script>$&", "dependencies": ["raw.orders"], "tier": 1.0, "path": "C:\\u003cdir $1" }
  ]
}`
const DRAWN = {
  'raw.orders': 'muted',
  '</script><b>$&': 'removed',
  'mart.</script>$&': 'added',
}
const AFTER_NAMES = ['mart.</script>$&', 'raw.orders']

const comparisonPanel = (app: App) => app.page.getByRole('region', { name: 'Comparison' })
const drawnEntities = async (app: App) =>
  Object.fromEntries(
    (await app.graph()).nodes.map((n) => [n.id, n.mark ?? (n.muted ? 'muted' : 'unmarked')]),
  )
const download = (app: App, item: string) =>
  downloadFrom(app.page, () => fileMenu(app.page).choose(item))

/** Saves a downloaded file where its recipient would, and returns its file:// URL. */
function save(info: TestInfo, fileName: string, buffer: Buffer) {
  const file = info.outputPath(fileName)
  fs.writeFileSync(file, buffer)
  return pathToFileURL(file).href
}

test('the File menu of a Comparison has everything but Open…', async ({ app }, info) => {
  await app.open(comparisonArtifact(info, 'menu.html', { before: BEFORE, after: AFTER }))

  await fileMenu(app.page).open()

  await expect(fileMenu(app.page).menu.getByRole('menuitem')).toHaveText([
    'Download JSON',
    'Download as HTML viewer',
    'Export PNG…',
  ])
})

test('Download JSON saves the "after" text exactly as embedded', async ({ app }, info) => {
  await app.open(comparisonArtifact(info, 'json.html', { before: BEFORE, after: AFTER }))

  const { filename, buffer } = await download(app, 'Download JSON')

  expect(filename).toMatch(/^graph-\d{4}-\d{2}-\d{2}-\d{4}\.json$/)
  expect(buffer.toString('utf8')).toBe(AFTER)
  expect(app.errors).toEqual([])
})

test('Download as HTML viewer saves the same Comparison, again and again', async ({
  app,
}, info) => {
  await app.open(comparisonArtifact(info, 'original.html', { before: BEFORE, after: AFTER }))
  expect(await drawnEntities(app)).toEqual(DRAWN)
  const sizes: number[] = []

  for (const fileName of ['first.html', 'second.html']) {
    const { filename, buffer } = await download(app, 'Download as HTML viewer')
    expect(filename).toMatch(/^graph-\d{4}-\d{2}-\d{2}-\d{4}\.html$/)
    sizes.push(buffer.length)
    await app.open(save(info, fileName, buffer))

    await expect(comparisonPanel(app)).toContainText('3 Changes')
    expect(await drawnEntities(app)).toEqual(DRAWN)
    expect((await download(app, 'Download JSON')).buffer.toString('utf8')).toBe(AFTER)
  }

  // Nothing accumulates in the file.
  expect(sizes[1]).toBe(sizes[0])
  expect(app.errors).toEqual([])
  expect(app.networkRequests).toEqual([])
})

const WAYS_TO_OPEN: { way: string; open: (app: App, name: string, text: string) => unknown }[] = [
  {
    way: 'opening',
    open: (app, name, text) =>
      openFile(app.page, { name, mimeType: 'text/html', buffer: Buffer.from(text) }),
  },
  { way: 'dropping', open: (app, name, text) => dropFiles(app.page, [{ name, text }]) },
]
for (const { way, open } of WAYS_TO_OPEN) {
  test(`${way} a Comparison file in a normal viewer opens only its "after" Document`, async ({
    app,
  }, info) => {
    const url = comparisonArtifact(info, 'comparison.html', { before: BEFORE, after: AFTER })
    const comparison = fs.readFileSync(fileURLToPath(url), 'utf8')
    await app.open()

    await open(app, 'comparison.html', comparison)

    await expect.poll(() => nodeIds(app)).toEqual(AFTER_NAMES)
    await expect(comparisonPanel(app)).toHaveCount(0)
    await expect(localEdits(app.page)).toBeVisible()
    const edit = editor(app.page)
    await edit.open()
    expect(await edit.text()).toBe(AFTER)
    await edit.cancel.click()

    // A download from here is an ordinary viewer, with no trace of the "before" Document.
    const { buffer } = await download(app, 'Download as HTML viewer')
    expect(buffer.toString('utf8')).not.toContain('\\u003c/script>\\u003cb>')
    await app.open(save(info, 'downloaded.html', buffer))
    expect(await nodeIds(app)).toEqual(AFTER_NAMES)
    expect((await app.graph()).nodes.every((n) => n.mark === null && !n.muted)).toBe(true)
    await expect(comparisonPanel(app)).toHaveCount(0)
    await expect(app.page.getByRole('button', { name: 'Edit data' })).toBeVisible()
    expect(app.errors).toEqual([])
  })
}

test('a download from a viewer with only a "before" Document is not a Comparison', async ({
  app,
}, info) => {
  // A pipeline that filled in only the second block: an ordinary viewer of the default Document.
  await app.open(comparisonArtifact(info, 'before-only.html', { before: BEFORE, after: '' }))
  await expect(comparisonPanel(app)).toHaveCount(0)
  const names = await nodeIds(app)

  const { buffer } = await download(app, 'Download as HTML viewer')

  await app.open(save(info, 'downloaded.html', buffer))
  await expect(comparisonPanel(app)).toHaveCount(0)
  expect(await nodeIds(app)).toEqual(names)
})

/** How many of the picture's pixels have exactly this rgb() colour. */
const pixelsOf = (page: Page, png: Buffer, colour: string) =>
  page.evaluate(
    async ({ src, colour }) => {
      const img = new Image()
      img.src = src
      await img.decode()
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      const context = canvas.getContext('2d')!
      context.drawImage(img, 0, 0)
      const { data } = context.getImageData(0, 0, img.width, img.height)
      const [r, g, b] = colour.match(/\d+/g)!.map(Number)
      let count = 0
      for (let i = 0; i < data.length; i += 4) {
        if (data[i] === r && data[i + 1] === g && data[i + 2] === b) count++
      }
      return count
    },
    { src: `data:image/png;base64,${png.toString('base64')}`, colour },
  )

async function exportPng(app: App) {
  await fileMenu(app.page).choose('Export PNG…')
  return downloadFrom(app.page, () =>
    app.page.getByRole('button', { name: 'Download PNG' }).click(),
  )
}

test('Export PNG saves the Comparison as currently drawn', async ({ app }, info) => {
  await app.open(comparisonArtifact(info, 'png.html', { before: BEFORE, after: AFTER }))
  const { page } = app
  const marked = async (mark: string) => (await app.graph()).nodes.find((n) => n.mark === mark)!
  const added = await marked('added')
  const removed = await marked('removed')

  const whole = await exportPng(app)

  expect(whole.filename).toMatch(/^graph-\d{4}-\d{2}-\d{2}-\d{4}\.png$/)
  fs.writeFileSync(info.outputPath('exported.png'), whole.buffer)
  for (const { colours } of [added, removed]) {
    // Most of a card, not a stray line: a card is at least 100 by 30, drawn at 2x.
    expect(await pixelsOf(page, whole.buffer, colours.background)).toBeGreaterThan(6000)
  }

  await page.mouse.click(added.renderedPosition.x, added.renderedPosition.y)
  await page.getByRole('radio', { name: 'Upstream' }).click()
  await page.getByRole('button', { name: 'Focus', exact: true }).click()
  await expect.poll(() => nodeIds(app)).toEqual(AFTER_NAMES)

  const focused = await exportPng(app)

  expect(await pixelsOf(page, focused.buffer, added.colours.background)).toBeGreaterThan(6000)
  expect(await pixelsOf(page, focused.buffer, removed.colours.background)).toBe(0)
  expect(app.errors).toEqual([])
})
