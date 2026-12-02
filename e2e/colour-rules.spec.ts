import { editor } from './support/editor'
import { expect, test, type App } from './support/fixtures'

async function node(app: App, id: string) {
  return (await app.graph()).nodes.find((n) => n.id === id)!
}

test('adding a Colour rule paints a stripe live, and priority picks the winning colour', async ({
  app,
}) => {
  await app.open()
  await app.apply(
    JSON.stringify({
      entities: [
        { name: 'raw.orders', dependencies: [] },
        { name: 'mart.orders', dependencies: ['raw.orders'] },
      ],
    }),
  )
  const { page } = app
  const uncoloured = await node(app, 'mart.orders')
  expect(uncoloured.colour).toBeNull()

  await page.getByRole('button', { name: 'Settings' }).click()
  const settings = page.getByRole('dialog', { name: 'Settings' })
  await settings.getByRole('textbox', { name: 'Teal match text' }).fill('mart')
  await settings.getByRole('switch', { name: 'Teal enabled' }).click()

  await expect.poll(async () => (await node(app, 'mart.orders')).colour).toBe('teal')
  const teal = await node(app, 'mart.orders')
  expect(teal.colours.stripe).not.toBe(uncoloured.colours.stripe)
  expect((await node(app, 'raw.orders')).colour).toBeNull()

  await settings.getByRole('textbox', { name: 'Purple match text' }).fill('orders')
  await settings.getByRole('switch', { name: 'Purple enabled' }).click()
  await expect.poll(async () => (await node(app, 'mart.orders')).colour).toBe('purple')
  expect((await node(app, 'raw.orders')).colour).toBe('purple')

  await settings.getByRole('button', { name: 'Move Teal up' }).click()
  await expect.poll(async () => (await node(app, 'mart.orders')).colour).toBe('teal')
  expect((await node(app, 'raw.orders')).colour).toBe('purple')

  await page.keyboard.press('Escape')
  const edit = editor(page)
  await edit.open()
  const { settings: written } = JSON.parse(await edit.text())
  expect(written.colourRules.map((r: { colour: string }) => r.colour)).toEqual([
    'bronze',
    'silver',
    'gold',
    'blue',
    'teal',
    'purple',
  ])
  expect(written.colourRules[4]).toEqual({ colour: 'teal', match: 'mart', enabled: true })
  expect(app.errors).toEqual([])
})

test('the default rules colour medallion layers, and the stripe follows the theme', async ({
  app,
}) => {
  await app.open()
  const edit = editor(app.page)
  await edit.open()
  await edit.replaceText(
    JSON.stringify({
      entities: [
        { name: 'lake.bronze.orders', dependencies: [] },
        { name: 'lake.gold.orders', dependencies: ['lake.bronze.orders'] },
      ],
    }),
  )
  await edit.apply.click()
  await expect.poll(async () => (await app.graph()).nodes.length).toBe(2)

  expect((await node(app, 'lake.bronze.orders')).colour).toBe('bronze')
  expect((await node(app, 'lake.gold.orders')).colour).toBe('gold')

  const light = (await node(app, 'lake.gold.orders')).colours.stripe
  await app.page.getByRole('button', { name: /switch to (light|dark) theme/i }).click()
  await expect
    .poll(async () => (await node(app, 'lake.gold.orders')).colours.stripe)
    .not.toBe(light)
  expect((await node(app, 'lake.gold.orders')).colour).toBe('gold')
})
