import { editor } from './support/editor'
import { expect, test, type App } from './support/fixtures'

async function node(app: App, id: string) {
  return (await app.graph()).nodes.find((n) => n.id === id)!
}

test('adding, recolouring, duplicating, reordering and removing Colour rules updates the graph live', async ({
  app,
}) => {
  await app.open()
  await app.apply(
    JSON.stringify({
      entities: [
        { name: 'raw.orders', dependencies: [] },
        { name: 'mart.orders', dependencies: ['raw.orders'] },
        { name: 'report.sales', dependencies: ['mart.orders'] },
      ],
    }),
  )
  const { page } = app
  const uncoloured = await node(app, 'mart.orders')
  expect(uncoloured.colour).toBeNull()

  await page.getByRole('button', { name: 'Settings' }).click()
  const settings = page.getByRole('dialog', { name: 'Settings' })
  await expect(settings).toContainText('No colour rules yet')

  await settings.getByRole('button', { name: 'Add rule' }).click()
  const rule1Input = settings.getByRole('textbox', { name: 'Rule 1 match text' })
  await expect(rule1Input).toBeFocused()
  await rule1Input.fill('mart')
  await settings.getByRole('button', { name: 'Rule 1 colour: Bronze' }).click()
  await page
    .getByRole('dialog', { name: 'Choose colour for rule 1' })
    .getByRole('button', { name: 'Teal' })
    .click()

  await expect.poll(async () => (await node(app, 'mart.orders')).colour).toBe('teal')
  const teal = await node(app, 'mart.orders')
  expect(teal.colours.stripe).not.toBe(uncoloured.colours.stripe)
  expect((await node(app, 'raw.orders')).colour).toBeNull()

  // Add a second rule using the same palette colour (teal).
  await settings.getByRole('button', { name: 'Add rule' }).click()
  await settings.getByRole('textbox', { name: 'Rule 2 match text' }).fill('report')
  await settings.getByRole('button', { name: 'Rule 2 colour: Bronze' }).click()
  await page
    .getByRole('dialog', { name: 'Choose colour for rule 2' })
    .getByRole('button', { name: 'Teal' })
    .click()
  await expect.poll(async () => (await node(app, 'report.sales')).colour).toBe('teal')

  // Add a third rule that matches both orders entities, then move it to the top.
  await settings.getByRole('button', { name: 'Add rule' }).click()
  await settings.getByRole('textbox', { name: 'Rule 3 match text' }).fill('orders')
  await settings.getByRole('button', { name: 'Rule 3 colour: Bronze' }).click()
  await page
    .getByRole('dialog', { name: 'Choose colour for rule 3' })
    .getByRole('button', { name: 'Purple' })
    .click()
  await expect.poll(async () => (await node(app, 'raw.orders')).colour).toBe('purple')
  expect((await node(app, 'mart.orders')).colour).toBe('teal')

  await settings.getByRole('button', { name: 'Move rule 3 up' }).click()
  await settings.getByRole('button', { name: 'Move rule 2 up' }).click()
  await expect.poll(async () => (await node(app, 'mart.orders')).colour).toBe('purple')

  // Remove the second rule (mart -> teal) and verify JSON persistence.
  await settings.getByRole('button', { name: 'Remove rule 2' }).click()

  await page.keyboard.press('Escape')
  const edit = editor(page)
  await edit.open()
  const { settings: written } = JSON.parse(await edit.text())
  expect(written.colourRules).toEqual([
    { colour: 'purple', match: 'orders', enabled: true },
    { colour: 'teal', match: 'report', enabled: true },
  ])
  expect(app.errors).toEqual([])
})

test('deleting all rules clears colourRules from settings, and stripes follow the theme', async ({
  app,
}) => {
  await app.open()
  await app.apply(
    JSON.stringify({
      entities: [
        { name: 'lake.bronze.orders', dependencies: [] },
        { name: 'lake.gold.orders', dependencies: ['lake.bronze.orders'] },
      ],
      settings: {
        colourRules: [{ colour: 'gold', match: 'gold', enabled: true }],
      },
    }),
  )

  expect((await node(app, 'lake.bronze.orders')).colour).toBeNull()
  expect((await node(app, 'lake.gold.orders')).colour).toBe('gold')

  const light = (await node(app, 'lake.gold.orders')).colours.stripe
  await app.page.getByRole('button', { name: /switch to (light|dark) theme/i }).click()
  await expect
    .poll(async () => (await node(app, 'lake.gold.orders')).colours.stripe)
    .not.toBe(light)
  expect((await node(app, 'lake.gold.orders')).colour).toBe('gold')

  await app.page.getByRole('button', { name: 'Settings' }).click()
  const settings = app.page.getByRole('dialog', { name: 'Settings' })
  await settings.getByRole('button', { name: 'Remove rule 1' }).click()
  await expect.poll(async () => (await node(app, 'lake.gold.orders')).colour).toBeNull()

  await app.page.keyboard.press('Escape')
  const edit = editor(app.page)
  await edit.open()
  const parsed = JSON.parse(await edit.text())
  expect(parsed.settings).toBeUndefined()
})
