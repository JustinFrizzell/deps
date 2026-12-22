import { downloadFrom, fileMenu } from './support/fileMenu'
import { editor } from './support/editor'
import { expect, test, type App } from './support/fixtures'
import { injectedArtifact } from './support/inject'

// Uneven formatting, settings, unknown properties and non-ASCII text, none of which
// re-serialising would keep.
const ORIGINAL = `{
    "owner":   "Zoë – データ",
  "settings": { "colourRules": [ ] },
  "entities": [
    {"name": "raw.orders", "dependencies": [], "description": "Ends a </script> $& block"},

    { "name": "mart.orders", "dependencies": ["raw.orders"], "tier": 1.0 },
    { "name": "mart.billing", "dependencies": [] }
  ]
}`
// Reading an injected document trims it and unescapes \u003c, so only applied text has these.
const EDITED = `${ORIGINAL.replace('"tier": 1.0', '"tier": 2.0, "path": "\\u003cdir"')}\n\n`
const INVALID = '{ "entities": [ { "name": " padded ", "dependencies": [] } ] }'

const downloadJson = (app: App) =>
  downloadFrom(app.page, () => fileMenu(app.page).choose('Download JSON'))
const localEdits = (app: App) => app.page.getByRole('region', { name: 'Local edits' })

test('Download JSON saves the applied text exactly', async ({ app }, info) => {
  await app.open(injectedArtifact(info, 'original.html', ORIGINAL))

  const { filename, buffer } = await downloadJson(app)

  expect(filename).toMatch(/^graph-\d{4}-\d{2}-\d{2}-\d{4}\.json$/)
  expect(buffer.toString('utf8')).toBe(ORIGINAL)
  await expect(localEdits(app)).toHaveCount(0)
  expect(app.errors).toEqual([])
  expect(app.networkRequests).toEqual([])
})

test('Download JSON includes Local edits and keeps them', async ({ app }, info) => {
  const url = injectedArtifact(info, 'original.html', ORIGINAL)
  await app.open(url)
  await app.apply(EDITED)

  expect((await downloadJson(app)).buffer.toString('utf8')).toBe(EDITED)

  await expect(localEdits(app)).toBeVisible()
  await app.open(url)
  await expect(localEdits(app)).toBeVisible()
  const edit = editor(app.page)
  await edit.open()
  expect(await edit.text()).toBe(EDITED)
})

test('Download JSON saves the whole Document while in Focus', async ({ app }, info) => {
  await app.open(injectedArtifact(info, 'original.html', ORIGINAL))
  const { page } = app
  const node = (await app.graph()).nodes.find((n) => n.id === 'mart.orders')!
  await page.mouse.click(node.renderedPosition.x, node.renderedPosition.y)
  await page.getByRole('radio', { name: 'Upstream' }).click()
  await page.getByRole('button', { name: 'Focus', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Focus' })).toContainText('Focused · 2 of 3')

  expect((await downloadJson(app)).buffer.toString('utf8')).toBe(ORIGINAL)
})

test('Download JSON is disabled while the applied Document has Validation errors', async ({
  app,
}, info) => {
  await app.open(injectedArtifact(info, 'invalid.html', INVALID))
  await editor(app.page).cancel.click()

  const file = fileMenu(app.page)
  await file.open()

  await expect(file.item('Download JSON')).toBeDisabled()
  expect(app.errors).toEqual([])
})
