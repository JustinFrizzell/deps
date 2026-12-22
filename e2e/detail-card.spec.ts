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

test('Esc clears the selection first, then closes the card until the next hover', async ({
  app,
}) => {
  await open(app)
  await hover(app, 'stg.orders')
  await app.page.mouse.down()
  await app.page.mouse.up()
  await expect.poll(() => selected(app)).toEqual(['stg.orders'])

  await app.page.keyboard.press('Escape')
  await expect.poll(() => selected(app)).toEqual([])
  await expect(card(app)).toBeVisible()

  await app.page.keyboard.press('Escape')
  await expect(card(app)).toBeHidden()

  await hover(app, 'mart.x')
  await expect(card(app).getByRole('heading', { level: 2 })).toHaveText('x')
})

test('Esc closes and unpins a pinned card', async ({ app }) => {
  await open(app)
  await hover(app, 'stg.orders')
  const pin = card(app).getByRole('button', { name: 'Pin card' })
  await pin.click()
  await expect(pin).toHaveAttribute('aria-pressed', 'true')

  await app.page.keyboard.press('Escape')
  await expect(card(app)).toBeHidden()

  await hover(app, 'mart.x')
  await expect(card(app).getByRole('heading', { level: 2 })).toHaveText('x')
  await expect(pin).toHaveAttribute('aria-pressed', 'false')
})

test('Esc leaves the card open while editing or creating an entity', async ({ app }) => {
  await open(app)
  const description = card(app).getByLabel('Description')
  const pressEscInAndOutOfField = async () => {
    await description.fill('Draft')
    await description.press('Escape')
    await expect(description).toHaveValue('Draft')
    await description.blur()
    await app.page.keyboard.press('Escape')
    await expect(description).toHaveValue('Draft')
  }

  await hover(app, 'stg.orders')
  await card(app).getByRole('button', { name: 'Edit entity' }).click()
  await pressEscInAndOutOfField()
  await card(app).getByRole('button', { name: 'Cancel' }).click()

  await app.page.mouse.click(40, 120, { button: 'right' })
  await app.page.getByRole('menuitem', { name: 'Add entity' }).click()
  await pressEscInAndOutOfField()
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

test('editing an entity updates display name, full name, description, and dependencies on save', async ({
  app,
}) => {
  await open(app)
  await hover(app, 'stg.orders')
  await card(app).getByRole('button', { name: 'Edit entity' }).click()

  // Display name edits keep namespace and sync the footer full name.
  const displayInput = card(app).getByLabel('Display name')
  const fullNameInput = card(app).getByLabel('Full name')
  await displayInput.fill('orders_v2')
  await expect(fullNameInput).toHaveValue('stg.orders_v2')

  // Update description.
  await card(app).getByLabel('Description').fill('Updated cleaned orders')

  // Remove raw.b from Depends on, and add mart.report to Used by via the embedded picker.
  await card(app).getByRole('button', { name: 'Remove raw.b' }).click()
  await card(app).getByRole('button', { name: 'Add Used by' }).click()
  await card(app).getByLabel('Search Used by').fill('report')
  await card(app).getByRole('list', { name: 'Available Used by' }).getByRole('button').click()

  await card(app).getByRole('button', { name: 'Save' }).click()

  // Card stays open in view mode on the renamed entity with updated details.
  await expect(card(app).getByRole('heading', { level: 2 })).toHaveText('orders_v2')
  await expect(card(app)).toContainText('Updated cleaned orders')
  await expect(card(app)).toContainText('1 in · 2 out')
  await expect(card(app)).toContainText('stg.orders_v2')

  // Graph reflects the rename cascade and updated edges.
  await expect
    .poll(async () => (await app.graph()).nodes.map((n) => n.id))
    .toContain('stg.orders_v2')
  await expect
    .poll(async () => (await app.graph()).nodes.map((n) => n.id))
    .not.toContain('stg.orders')
})

test('saving only a description updates the card without moving the view', async ({ app }) => {
  await open(app)
  await hover(app, 'stg.orders')
  await app.page.mouse.wheel(0, -200)
  await expect(card(app)).toBeVisible()
  await card(app).getByRole('button', { name: 'Edit entity' }).click()
  const before = await app.graph()

  for (const description of ['First description', 'Second description']) {
    await card(app).getByLabel('Description').fill(description)
    await card(app).getByRole('button', { name: 'Save' }).click()
    await expect(card(app)).toContainText(description)
    const after = await app.graph()
    expect(after.ready).toBe(true)
    expect({ zoom: after.zoom, pan: after.pan }).toEqual({ zoom: before.zoom, pan: before.pan })
    await card(app).getByRole('button', { name: 'Edit entity' }).click()
  }
})

test('typing a dotted display name does not repeat text in the footer full name', async ({
  app,
}) => {
  await open(app)
  await hover(app, 'stg.orders')
  await card(app).getByRole('button', { name: 'Edit entity' }).click()

  const displayInput = card(app).getByLabel('Display name')
  const fullNameInput = card(app).getByLabel('Full name')

  await displayInput.fill('')
  await displayInput.pressSequentially('home.xlsx')

  await expect(displayInput).toHaveValue('home.xlsx')
  await expect(fullNameInput).toHaveValue('stg.home.xlsx')
})

test('deleting an entity from edit mode warns with dependent count and removes it', async ({
  app,
}) => {
  await open(app)
  await hover(app, 'stg.orders')
  await card(app).getByRole('button', { name: 'Edit entity' }).click()
  await card(app).getByRole('button', { name: 'Delete entity' }).click()

  const dialog = app.page.getByRole('alertdialog')
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText('stg.orders')
  await expect(dialog).toContainText('1 dependent entity')
  await dialog.getByRole('button', { name: 'Delete entity' }).click()

  await expect(card(app)).toBeHidden()
  await expect
    .poll(async () => (await app.graph()).nodes.map((n) => n.id))
    .not.toContain('stg.orders')
})

test('right-clicking empty canvas opens ContextMenu to add a new entity', async ({ app }) => {
  await open(app)

  // Right-click empty space in the top-left corner of the canvas.
  await app.page.mouse.click(40, 120, { button: 'right' })
  await app.page.getByRole('menuitem', { name: 'Add entity' }).click()

  await expect(card(app)).toBeVisible()
  await card(app).getByLabel('Full name').fill('mart.new_kpi')
  await expect(card(app).getByLabel('Display name')).toHaveValue('new_kpi')
  await card(app).getByLabel('Description').fill('Brand new metric')
  await card(app).getByRole('button', { name: 'Create' }).click()

  await expect(card(app).getByRole('heading', { level: 2 })).toHaveText('new_kpi')
  await expect(card(app)).toContainText('Brand new metric')
  await expect
    .poll(async () => (await app.graph()).nodes.map((n) => n.id))
    .toContain('mart.new_kpi')
})
