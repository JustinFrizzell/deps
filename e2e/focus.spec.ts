import type { App } from './support/fixtures'
import { expect, test } from './support/fixtures'

const DOCUMENT = {
  entities: [
    { name: 'raw.orders', dependencies: [] },
    { name: 'raw.customers', dependencies: [] },
    { name: 'staging.orders', dependencies: ['raw.orders'] },
    { name: 'staging.customers', dependencies: ['raw.customers'] },
    { name: 'mart.orders', dependencies: ['staging.orders', 'staging.customers', 'raw.orders'] },
    { name: 'mart.billing', dependencies: [] },
  ],
}

const controls = (app: App) => app.page.getByRole('toolbar', { name: 'Canvas controls' })
const focusButton = (app: App) => controls(app).getByRole('button', { name: 'Focus' })
const traceToggle = (app: App, name: string) => controls(app).getByRole('radio', { name })
const focusPill = (app: App) => app.page.getByRole('region', { name: 'Focus' })

async function open(app: App) {
  await app.open()
  await app.apply(JSON.stringify(DOCUMENT))
}

async function clickEntity(app: App, id: string) {
  const node = (await app.graph()).nodes.find((n) => n.id === id)!
  await app.page.mouse.click(node.renderedPosition.x, node.renderedPosition.y)
}

async function clickEmptyCanvas(app: App) {
  const { height } = app.page.viewportSize()!
  await app.page.mouse.click(10, height - 10)
}

async function nodeIds(app: App) {
  return (await app.graph()).nodes.map((n) => n.id).sort()
}

test('Focus narrows to traced entities, allows further narrowing, and stays active on canvas click', async ({
  app,
}) => {
  await open(app)
  await expect(focusButton(app)).toBeDisabled()

  // Selecting an entity without a trace keeps Focus disabled.
  await clickEntity(app, 'mart.orders')
  await expect(focusButton(app)).toBeDisabled()

  // Tracing upstream enables Focus.
  await traceToggle(app, 'Upstream').click()
  await expect(focusButton(app)).toBeEnabled()

  await focusButton(app).click()
  await expect
    .poll(() => nodeIds(app))
    .toEqual(['mart.orders', 'raw.customers', 'raw.orders', 'staging.customers', 'staging.orders'])
  await expect(focusPill(app)).toContainText('Focused · 5 of 6')
  // Already focused on the exact highlighted set, so Focus disables until narrowed further.
  await expect(focusButton(app)).toBeDisabled()

  // Narrow further by selecting staging.orders inside the frozen snapshot.
  await clickEntity(app, 'staging.orders')
  await expect(focusButton(app)).toBeEnabled()
  await focusButton(app).click()
  await expect.poll(() => nodeIds(app)).toEqual(['raw.orders', 'staging.orders'])
  await expect(focusPill(app)).toContainText('Focused · 2 of 6')

  // Clicking empty canvas clears selection and trace without exiting Focus.
  await clickEmptyCanvas(app)
  await expect(focusPill(app)).toContainText('Focused · 2 of 6')
  await expect.poll(() => nodeIds(app)).toEqual(['raw.orders', 'staging.orders'])
  await expect(traceToggle(app, 'Upstream')).toBeDisabled()

  // Clicking × on the Focus pill exits Focus and restores all entities.
  await focusPill(app).getByRole('button', { name: 'Exit focus' }).click()
  await expect(focusPill(app)).toBeHidden()
  await expect.poll(() => nodeIds(app)).toHaveLength(6)
})

test('Reset to fit keeps Focus active, and the Focus pill exits while keeping selection', async ({
  app,
}) => {
  await open(app)
  await clickEntity(app, 'staging.orders')
  await traceToggle(app, 'Both directions').click()
  await focusButton(app).click()
  await expect.poll(() => nodeIds(app)).toEqual(['mart.orders', 'raw.orders', 'staging.orders'])

  // Induced subgraph includes the bypass dependency raw.orders -> mart.orders.
  const edges = (await app.graph()).edges.map((e) => `${e.source}->${e.target}`).sort()
  expect(edges).toEqual([
    'raw.orders->mart.orders',
    'raw.orders->staging.orders',
    'staging.orders->mart.orders',
  ])

  await controls(app).getByRole('button', { name: 'Reset to fit' }).click()
  await expect(focusPill(app)).toContainText('Focused · 3 of 6')

  // Clicking × on the pill exits Focus but keeps selection and trace active.
  await focusPill(app).getByRole('button', { name: 'Exit focus' }).click()
  await expect(focusPill(app)).toBeHidden()
  await expect.poll(() => nodeIds(app)).toHaveLength(6)
  await expect(traceToggle(app, 'Both directions')).toBeChecked()
})

test('Focus works with search matches, clears off-canvas selection, and exits on outside pick', async ({
  app,
}) => {
  await open(app)
  // Select and trace an entity that will NOT be in the search-based Focus.
  await clickEntity(app, 'mart.billing')
  await traceToggle(app, 'Upstream').click()

  const search = app.page.getByRole('searchbox', { name: 'Search entities' })
  await search.fill('orders')
  await expect(focusButton(app)).toBeEnabled()

  await focusButton(app).click()
  await expect.poll(() => nodeIds(app)).toEqual(['mart.orders', 'raw.orders', 'staging.orders'])
  await expect(focusPill(app)).toContainText('Focused · 3 of 6')

  // Clearing search leaves all focused entities unfaded (off-canvas selection was cleared).
  await search.fill('')
  await expect
    .poll(async () => (await app.graph()).nodes.filter((n) => n.classes.includes('faded')))
    .toEqual([])

  // Picking an entity outside the focused subset exits Focus and selects it.
  await search.fill('billing')
  await search.press('Enter')
  await expect(focusPill(app)).toBeHidden()
  await expect.poll(() => nodeIds(app)).toHaveLength(6)
})
