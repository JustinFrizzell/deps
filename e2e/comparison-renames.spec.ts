import type { TestInfo } from '@playwright/test'
import { comparisonPanel, drawnEntities, entityCard, selected } from './support/comparison'
import { documentText, type Entities } from './support/doc'
import { expect, test, type App } from './support/fixtures'
import { comparisonArtifact } from './support/inject'

// `stg.order` and `mart.sale` are both renamed, and `dash.sales` depends on both.
const BEFORE: Entities = {
  'raw.orders': {},
  'stg.order': { dependencies: ['raw.orders'], owner: 'Ann', tier: 1 },
  'raw.sales': {},
  'mart.sale': { dependencies: ['raw.orders', 'raw.sales'] },
  'dash.sales': { dependencies: ['mart.sale', 'stg.order'] },
}
const AFTER: Entities = {
  'raw.orders': {},
  'staging.orders': { dependencies: ['raw.orders'], owner: 'Bo', tier: 1 },
  'raw.sales': {},
  'mart.sales_daily': { dependencies: ['raw.orders', 'raw.sales'] },
  'dash.sales': { dependencies: ['mart.sales_daily', 'staging.orders'] },
}

const open = (app: App, info: TestInfo) =>
  app.open(
    comparisonArtifact(info, 'renames.html', {
      before: documentText(BEFORE),
      after: documentText(AFTER),
    }),
  )

const renamedSection = (app: App) =>
  entityCard(app)
    .locator('section')
    .filter({ has: app.page.getByRole('heading', { name: 'Likely renamed', exact: true }) })
const search = (app: App) => app.page.getByRole('searchbox', { name: 'Search entities' })
async function hover(app: App, id: string) {
  const { x, y } = (await app.graph()).nodes.find((n) => n.id === id)!.renderedPosition
  await app.page.mouse.move(x, y, { steps: 3 })
  await expect(entityCard(app).locator('footer')).toHaveText(id)
}

test('a likely rename is one altered node, and its card shows both full names', async ({
  app,
}, info) => {
  await open(app, info)

  expect(await drawnEntities(app)).toEqual({
    'staging.orders': 'altered',
    'mart.sales_daily': 'altered',
  })
  await expect(comparisonPanel(app)).toContainText('2 Changes')
  await expect(comparisonPanel(app)).toContainText('0 Affected')
  await expect(comparisonPanel(app)).toContainText('1 Change hidden')

  await hover(app, 'staging.orders')
  await expect(renamedSection(app)).toContainText('−Old value: stg.order+New value: staging.orders')
  await expect(entityCard(app).getByRole('row').first()).toContainText(
    '−Old value: Ann+New value: Bo',
  )
  expect(app.errors).toEqual([])
})

test("a renamed entity's altered properties make others Affected without the filter", async ({
  app,
}, info) => {
  await open(app, info)
  await comparisonPanel(app).getByRole('switch', { name: 'Structure only' }).click()

  await expect
    .poll(() => drawnEntities(app))
    .toEqual({
      'staging.orders': 'altered',
      'mart.sales_daily': 'altered',
      '[dash.sales]': '1 Affected',
    })
  await expect(comparisonPanel(app)).toContainText('3 Changes')
  await expect(comparisonPanel(app)).toContainText('1 Affected')
})

test('search finds a renamed entity by its old name, on the full graph too', async ({
  app,
}, info) => {
  await open(app, info)
  const find = async () => {
    await search(app).fill('stg.order')
    const results = app.page.getByRole('list', { name: 'Search results' }).getByRole('button')
    await expect(results).toHaveCount(1)
    await expect(results).toHaveAccessibleName('staging.orders, likely renamed from stg.order')
    await search(app).press('Enter')
    await expect.poll(() => selected(app)).toEqual(['staging.orders'])
  }
  await find()

  await app.page.getByRole('button', { name: 'Show the full graph' }).click()
  await expect.poll(async () => Object.keys(await drawnEntities(app))).toHaveLength(5)
  await find()
  await app.page.mouse.move(700, 790)
  await hover(app, 'staging.orders')
  await expect(renamedSection(app)).toContainText('stg.order')
  await entityCard(app).getByRole('button', { name: 'dash.sales', exact: true }).click()
  await expect.poll(() => selected(app)).toEqual(['dash.sales'])
  await entityCard(app).getByRole('button', { name: 'Close card' }).click()
  await app.page.mouse.move(700, 790)
  await hover(app, 'dash.sales')
  // The card's links lead to renamed entities by their new names.
  await entityCard(app).getByRole('button', { name: 'mart.sales_daily', exact: true }).click()
  await expect.poll(() => selected(app)).toEqual(['mart.sales_daily'])
})
