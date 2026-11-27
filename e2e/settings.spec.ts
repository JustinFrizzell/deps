import { editor } from './support/editor'
import { expect, test, type App } from './support/fixtures'

/** Each node's model size: rendered size divided by zoom, so fitting doesn't affect it. */
async function nodeSizes(app: App) {
  const { ready, zoom, nodes } = await app.graph()
  if (!ready) return null
  return Object.fromEntries(
    nodes.map((n) => [n.id, { w: n.renderedWidth / zoom, h: n.renderedHeight / zoom }]),
  )
}

test('changing node size restyles the graph and writes the override into the editor', async ({
  app,
}) => {
  await app.open()
  const { page } = app
  const before = (await nodeSizes(app))!

  await page.getByRole('button', { name: 'Settings' }).click()
  const settings = page.getByRole('dialog', { name: 'Settings' })
  await settings.getByRole('radio', { name: 'Large' }).click()

  await expect
    .poll(async () => {
      const after = await nodeSizes(app)
      return (
        after !== null &&
        Object.keys(before).every(
          (id) => after[id]!.w > before[id]!.w + 5 && after[id]!.h > before[id]!.h + 5,
        )
      )
    })
    .toBe(true)

  await page.keyboard.press('Escape')
  await expect(settings).toBeHidden()
  const edit = editor(page)
  await edit.open()
  const document = JSON.parse(await edit.text())
  expect(document.settings).toEqual({ nodeSize: 'large' })
  expect(document.entities.map((e: { name: string }) => e.name)).toEqual([
    'raw.orders',
    'mart.orders',
  ])
  await edit.cancel.click()

  await page.getByRole('button', { name: 'Settings' }).click()
  await settings.getByRole('radio', { name: 'Medium' }).click()
  await page.keyboard.press('Escape')
  await edit.open()

  expect(JSON.parse(await edit.text())).not.toHaveProperty('settings')
  await expect
    .poll(async () => {
      const after = await nodeSizes(app)
      return after && Object.keys(before).every((id) => Math.abs(after[id]!.w - before[id]!.w) < 1)
    })
    .toBe(true)
})

test('a bad settings value is a Warning that does not block Apply', async ({ app }) => {
  await app.open()
  const edit = editor(app.page)
  await edit.open()

  await edit.replaceText(
    JSON.stringify({ entities: [{ name: 'a', dependencies: [] }], settings: { nodeSize: 'huge' } }),
  )

  await expect(edit.problems).toContainText('nodeSize')
  await expect(edit.apply).toBeEnabled()
  await edit.apply.click()
  await expect(edit.dialog).toBeHidden()
  await expect.poll(async () => (await app.graph()).nodes.map((n) => n.id)).toEqual(['a'])
})
