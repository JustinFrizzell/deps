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
  await expect(card(app)).toContainText('2 in · 1 out')
  await expect(card(app).getByRole('row', { name: 'owner.team' })).toContainText('data')
  await expect(card(app).getByRole('row', { name: 'owner.team' })).not.toContainText('"data"')
  await expect(card(app).getByRole('row', { name: 'tags' }).getByRole('listitem')).toHaveText([
    'core',
    'daily',
  ])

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

test('the card header reflects the colour from the first matching Colour rule', async ({ app }) => {
  await app.open()
  await app.apply(
    JSON.stringify({
      entities: [
        { name: 'silver.orders', dependencies: [] },
        { name: 'gold.sales', dependencies: ['silver.orders'] },
      ],
      settings: {
        colourRules: [
          { colour: 'silver', match: 'silver', enabled: true },
          { colour: 'gold', match: 'gold', enabled: true },
        ],
      },
    }),
  )
  const header = card(app).locator('header')
  await hover(app, 'gold.sales')
  await expect(header).toHaveAttribute('data-colour', 'gold')
  const goldBg = await header.evaluate((el) => getComputedStyle(el).backgroundColor)
  expect(goldBg).not.toBe('rgba(0, 0, 0, 0)')

  await hover(app, 'silver.orders')
  await expect(header).toHaveAttribute('data-colour', 'silver')
  const silverBg = await header.evaluate((el) => getComputedStyle(el).backgroundColor)
  expect(silverBg).not.toBe('rgba(0, 0, 0, 0)')
  expect(silverBg).not.toBe(goldBg)
})

test('URL string properties and URL array items render as external links', async ({ app }) => {
  await app.open()
  await app.apply(
    JSON.stringify({
      entities: [
        {
          name: 'mart.revenue',
          dependencies: [],
          docs: 'https://docs.example.com/revenue',
          runbooks: ['https://runbooks.example.com/a', 'plain-text'],
          unsafe: 'javascript:alert(1)',
          emptyText: '',
        },
      ],
    }),
  )
  await hover(app, 'mart.revenue')

  const docsLink = card(app).getByRole('row', { name: 'docs' }).getByRole('link')
  await expect(docsLink).toHaveAttribute('href', 'https://docs.example.com/revenue')
  await expect(docsLink).toHaveAttribute('target', '_blank')
  await expect(docsLink).toHaveAttribute('rel', 'noopener noreferrer')

  const runbooksRow = card(app).getByRole('row', { name: 'runbooks' })
  await expect(runbooksRow.getByRole('link')).toHaveAttribute(
    'href',
    'https://runbooks.example.com/a',
  )
  await expect(runbooksRow.getByRole('listitem')).toHaveText([
    'https://runbooks.example.com/a',
    'plain-text',
  ])

  const unsafeRow = card(app).getByRole('row', { name: 'unsafe' })
  await expect(unsafeRow.getByRole('link')).toHaveCount(0)
  await expect(unsafeRow).toContainText('javascript:alert(1)')

  await expect(card(app).getByRole('row', { name: 'emptyText' })).toContainText('""')
})

test('dragging the header moves the card, persists across close/reopen, and double-click resets', async ({
  app,
}) => {
  await open(app)
  await hover(app, 'stg.orders')

  const header = card(app).locator('header')
  const initialBox = (await card(app).boundingBox())!
  const headerBox = (await header.boundingBox())!

  const startX = headerBox.x + 60
  const startY = headerBox.y + 20
  await app.page.mouse.move(startX, startY)
  await app.page.mouse.down()
  await app.page.mouse.move(startX - 240, startY + 120, { steps: 6 })
  await app.page.mouse.up()

  const draggedBox = (await card(app).boundingBox())!
  expect(draggedBox.x).toBeLessThan(initialBox.x - 150)
  expect(draggedBox.y).toBeGreaterThan(initialBox.y + 80)

  // Dragging does not automatically pin the card.
  await expect(card(app).getByRole('button', { name: 'Pin card' })).toHaveAttribute(
    'aria-pressed',
    'false',
  )

  // Closing and hovering again keeps the dragged position.
  await card(app).getByRole('button', { name: 'Close card' }).click()
  await expect(card(app)).toBeHidden()
  await hover(app, 'mart.x')
  await expect(card(app)).toBeVisible()
  const reopenedBox = (await card(app).boundingBox())!
  expect(Math.abs(reopenedBox.x - draggedBox.x)).toBeLessThan(2)
  expect(Math.abs(reopenedBox.y - draggedBox.y)).toBeLessThan(2)

  // Double-clicking the header resets to the default top-right position.
  await header.dblclick({ position: { x: 60, y: 20 } })
  const resetBox = (await card(app).boundingBox())!
  expect(Math.abs(resetBox.x - initialBox.x)).toBeLessThan(2)
  expect(Math.abs(resetBox.y - initialBox.y)).toBeLessThan(2)
})
