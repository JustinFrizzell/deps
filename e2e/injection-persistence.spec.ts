import type { Page } from '@playwright/test'
import { editor } from './support/editor'
import { expect, test, type App } from './support/fixtures'
import { injectedArtifact } from './support/inject'

const doc = (...entities: [string, string[]][]) =>
  JSON.stringify(
    { entities: entities.map(([name, dependencies]) => ({ name, dependencies })) },
    null,
    2,
  )

const PIPELINE = doc(['src.customers', []], ['mart.customers', ['src.customers']])
const FINANCE = doc(['files.budget.xlsx', []], ['report.budget', ['files.budget.xlsx']])
const EDITED_PIPELINE = doc(
  ['src.customers', []],
  ['stg.customers', ['src.customers']],
  ['mart.customers', ['stg.customers']],
)

const nodeIds = async (app: App) => (await app.graph()).nodes.map((n) => n.id).sort()
const localEdits = (page: Page) => page.getByRole('region', { name: 'Local edits' })

test('an injected document opens already loaded, with no Local edits', async ({ app }, info) => {
  const withMarkup = JSON.stringify({
    entities: [
      {
        name: 'src.customers',
        dependencies: [],
        description: 'Ends a </script> block <b>',
        path: 'C:\\u003cdir',
      },
    ],
  })
  await app.open(injectedArtifact(info, 'injected.html', withMarkup))

  expect(await nodeIds(app)).toEqual(['src.customers'])
  await expect(localEdits(app.page)).toHaveCount(0)
  const edit = editor(app.page)
  await edit.open()
  expect(await edit.text()).toContain('Ends a </script> block <b>')
  expect(await edit.text()).toContain('"path":"C:\\\\u003cdir"')
  expect(app.errors).toEqual([])
})

test('applied edits survive a reload, with a Local edits indicator', async ({ app }, info) => {
  const url = injectedArtifact(info, 'pipeline.html', PIPELINE)
  await app.open(url)
  await expect(localEdits(app.page)).toHaveCount(0)

  await app.apply(EDITED_PIPELINE)
  await app.open(url)

  expect(await nodeIds(app)).toEqual(['mart.customers', 'src.customers', 'stg.customers'])
  await expect(localEdits(app.page)).toBeVisible()
})

test('settings changes survive a reload too', async ({ app }) => {
  await app.open()
  await app.page.getByRole('button', { name: 'Settings' }).click()
  await app.page.getByRole('switch', { name: 'Rule 4 enabled' }).click()
  await app.page.keyboard.press('Escape')

  await app.open()

  const edit = editor(app.page)
  await edit.open()
  expect(await edit.text()).toContain('"enabled": false')
})

test('two injected files keep their Local edits apart', async ({ app }, info) => {
  const pipeline = injectedArtifact(info, 'pipeline.html', PIPELINE)
  const finance = injectedArtifact(info, 'finance.html', FINANCE)
  await app.open(pipeline)
  await app.apply(EDITED_PIPELINE)

  await app.open(finance)
  expect(await nodeIds(app)).toEqual(['files.budget.xlsx', 'report.budget'])
  await expect(localEdits(app.page)).toHaveCount(0)

  await app.open(pipeline)
  expect(await nodeIds(app)).toEqual(['mart.customers', 'src.customers', 'stg.customers'])
})

test('a rerun with new injected data starts fresh', async ({ app }, info) => {
  await app.open(injectedArtifact(info, 'v1.html', PIPELINE))
  await app.apply(EDITED_PIPELINE)

  await app.open(injectedArtifact(info, 'v2.html', doc(['src.customers', []])))

  expect(await nodeIds(app)).toEqual(['src.customers'])
})

test('Reset to original asks first, then discards the Local edits', async ({ app }, info) => {
  const url = injectedArtifact(info, 'pipeline.html', PIPELINE)
  await app.open(url)
  await app.apply(EDITED_PIPELINE)
  const { page } = app
  const confirm = page.getByRole('alertdialog', { name: 'Reset to original?' })

  await localEdits(page).getByRole('button', { name: 'Reset to original' }).click()
  await expect(confirm).toBeVisible()
  await confirm.getByRole('button', { name: 'Cancel' }).click()
  await expect(confirm).toBeHidden()
  expect(await nodeIds(app)).toEqual(['mart.customers', 'src.customers', 'stg.customers'])

  await localEdits(page).getByRole('button', { name: 'Reset to original' }).click()
  await confirm.getByRole('button', { name: 'Reset' }).click()

  await expect(confirm).toBeHidden()
  await expect(localEdits(page)).toHaveCount(0)
  await expect.poll(() => nodeIds(app)).toEqual(['mart.customers', 'src.customers'])
  const edit = editor(page)
  await edit.open()
  expect(await edit.text()).toBe(PIPELINE)
  await edit.cancel.click()

  await app.open(url)
  expect(await nodeIds(app)).toEqual(['mart.customers', 'src.customers'])
})

test('an invalid injected document opens the editor with its errors and an empty graph', async ({
  app,
}, info) => {
  const invalid = '{ "entities": [ { "name": " padded ", "dependencies": [] } ] }'
  await app.open(injectedArtifact(info, 'invalid.html', invalid))

  const edit = editor(app.page)
  await expect(edit.dialog).toBeVisible()
  await expect(edit.problems).toContainText('whitespace')
  await expect(edit.apply).toBeDisabled()
  expect(await edit.text()).toBe(invalid)
  expect((await app.graph()).nodes).toEqual([])
})

test('Settings are disabled while the applied document has errors, leaving its text alone', async ({
  app,
}, info) => {
  const invalid = '{ "entities": [ { "name": " padded ", "dependencies": [] } ] }'
  await app.open(injectedArtifact(info, 'invalid.html', invalid))
  const { page } = app
  const edit = editor(page)
  await edit.cancel.click()
  await expect(edit.dialog).toBeHidden()

  await page.getByRole('button', { name: 'Settings' }).click()
  const settings = page.getByRole('dialog', { name: 'Settings' })
  await expect(settings).toContainText('Fix the Validation errors')
  await expect(settings.getByRole('button', { name: 'Add rule' })).toBeDisabled()

  await page.keyboard.press('Escape')
  await edit.open()
  expect(await edit.text()).toBe(invalid)
  await expect(localEdits(page)).toHaveCount(0)
})

test.describe('when the browser blocks storage', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const deny = () => {
        throw new DOMException('The operation is insecure.', 'SecurityError')
      }
      Storage.prototype.getItem = deny
      Storage.prototype.setItem = deny
      Storage.prototype.removeItem = deny
    })
  })

  test('warns that edits will not be saved, and still works', async ({ app }) => {
    await app.open()

    const warning = app.page.getByRole('alert').filter({ hasText: "won't be saved" })
    await expect(warning).toBeVisible()
    await app.apply(EDITED_PIPELINE)
    expect(await nodeIds(app)).toEqual(['mart.customers', 'src.customers', 'stg.customers'])
    // The failed save adds no second warning.
    await expect(app.page.getByRole('alert')).toHaveCount(1)

    await warning.getByRole('button', { name: 'Dismiss' }).click()
    await expect(warning).toBeHidden()
    await expect(app.page.getByRole('alert')).toHaveCount(0)
  })
})
