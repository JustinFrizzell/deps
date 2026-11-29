import type { App } from './support/fixtures'
import { expect, test } from './support/fixtures'

const DOCUMENT = {
  entities: [
    { name: 'raw.a', dependencies: [] },
    { name: 'raw.b', dependencies: [] },
    {
      name: 'stg.orders',
      description: 'Cleaned orders',
      dependencies: ['raw.a', 'raw.b'],
      owner: { team: 'data' },
      tags: ['core', 'daily'],
    },
    { name: 'mart.x', dependencies: ['stg.orders'] },
    { name: 'mart.report', dependencies: ['mart.x'] },
  ],
}

const card = (app: App) => app.page.getByRole('complementary', { name: 'Entity details' })

async function open(app: App) {
  await app.open()
  await app.apply(JSON.stringify(DOCUMENT))
}

async function hover(app: App, id: string) {
  const node = (await app.graph()).nodes.find((n) => n.id === id)!
  await app.page.mouse.move(node.renderedPosition.x, node.renderedPosition.y, { steps: 5 })
}

async function selected(app: App) {
  return (await app.graph()).nodes.filter((n) => n.classes.includes('selected')).map((n) => n.id)
}

test('the card is hidden until the first hover, then shows the last hovered entity', async ({
  app,
}) => {
  await open(app)
  await expect(card(app)).toBeHidden()

  await hover(app, 'stg.orders')
  await expect(card(app)).toBeVisible()
  await expect(card(app).getByRole('heading', { level: 2 })).toHaveText('orders')
  await expect(card(app)).toContainText('stg')
  await expect(card(app)).toContainText('Cleaned orders')
  await expect(card(app)).toContainText('2 upstream')
  await expect(card(app)).toContainText('2 downstream')
  await expect(card(app).getByRole('row', { name: 'owner.team' })).toContainText('"data"')
  await expect(card(app).getByRole('row', { name: 'tags' })).toContainText('["core","daily"]')

  // Moving off the entity keeps the card on it. Straight down stays clear of other nodes, as
  // stg.orders is alone in its layer.
  const orders = (await app.graph()).nodes.find((n) => n.id === 'stg.orders')!
  await app.page.mouse.move(
    orders.renderedPosition.x,
    orders.renderedPosition.y + orders.renderedHeight * 2,
    { steps: 5 },
  )
  await expect(card(app).getByRole('heading', { level: 2 })).toHaveText('orders')

  await hover(app, 'mart.x')
  await expect(card(app).getByRole('heading', { level: 2 })).toHaveText('x')
  await expect(card(app)).toContainText('mart.x')
})

test('pin locks the card against hover; × hides and unlocks it until the next hover', async ({
  app,
}) => {
  await open(app)
  await hover(app, 'stg.orders')

  const pin = card(app).getByRole('button', { name: 'Pin card' })
  await pin.click()
  await expect(pin).toHaveAttribute('aria-pressed', 'true')
  await hover(app, 'mart.x')
  await expect(card(app).getByRole('heading', { level: 2 })).toHaveText('orders')

  await card(app).getByRole('button', { name: 'Close card' }).click()
  await expect(card(app)).toBeHidden()

  await hover(app, 'mart.report')
  await expect(card(app)).toBeVisible()
  await expect(card(app).getByRole('heading', { level: 2 })).toHaveText('report')
  await expect(card(app).getByRole('button', { name: 'Pin card' })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  await hover(app, 'raw.a')
  await expect(card(app).getByRole('heading', { level: 2 })).toHaveText('a')
})

test('clicking a "Depends on" or "Used by" link selects and centres that entity', async ({
  app,
}) => {
  await open(app)
  await hover(app, 'stg.orders')
  await card(app).getByRole('button', { name: 'Pin card' }).click()

  const dependsOn = card(app).getByRole('list', { name: 'Depends on' })
  await expect(dependsOn.getByRole('button')).toHaveText(['a', 'b'])
  await dependsOn.getByRole('button', { name: 'raw.a' }).click()
  await expect.poll(() => selected(app)).toEqual(['raw.a'])
  const centred = async (id: string) => {
    const { nodes } = await app.graph()
    const { width, height } = app.page.viewportSize()!
    const { x, y } = nodes.find((n) => n.id === id)!.renderedPosition
    return Math.abs(x - width / 2) < 2 && Math.abs(y - height / 2) < 2
  }
  await expect.poll(() => centred('raw.a')).toBe(true)

  await card(app)
    .getByRole('list', { name: 'Used by' })
    .getByRole('button', { name: 'mart.x' })
    .click()
  await expect.poll(() => selected(app)).toEqual(['mart.x'])
  await expect.poll(() => centred('mart.x')).toBe(true)
})

test('the card shows the colour from the first matching Colour rule', async ({ app }) => {
  await app.open()
  await app.apply(
    JSON.stringify({
      entities: [
        { name: 'silver.orders', dependencies: [] },
        { name: 'gold.sales', dependencies: ['silver.orders'] },
      ],
    }),
  )
  await hover(app, 'gold.sales')
  await expect(card(app)).toContainText('Gold')
  await hover(app, 'silver.orders')
  await expect(card(app)).toContainText('Silver')
})
