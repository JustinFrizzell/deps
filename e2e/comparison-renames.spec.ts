import type { TestInfo } from '@playwright/test'
import { expect, test, type App } from './support/fixtures'
import { comparisonArtifact } from './support/inject'

type Entries = Record<string, { dependencies?: string[]; [key: string]: unknown }>

const text = (entries: Entries) =>
  JSON.stringify({
    entities: Object.entries(entries).map(([name, entry]) => ({
      name,
      dependencies: [],
      ...entry,
    })),
  })

// `stg.order` and `mart.sale` are both renamed, and the second depends on the first.
const BEFORE: Entries = {
  'raw.orders': {},
  'stg.order': { dependencies: ['raw.orders'], owner: 'Ann', tier: 1 },
  'mart.sale': { dependencies: ['stg.order'] },
  'dash.sales': { dependencies: ['mart.sale', 'stg.order'] },
}
const AFTER: Entries = {
  'raw.orders': {},
  'staging.orders': { dependencies: ['raw.orders'], owner: 'Bo', tier: 1 },
  'mart.sales_daily': { dependencies: ['staging.orders'] },
  'dash.sales': { dependencies: ['mart.sales_daily', 'staging.orders'] },
}

const open = (app: App, info: TestInfo) =>
  app.open(comparisonArtifact(info, 'renames.html', { before: text(BEFORE), after: text(AFTER) }))

const panel = (app: App) => app.page.getByRole('region', { name: 'Comparison' })
const card = (app: App) => app.page.getByRole('complementary', { name: 'Entity details' })
const renamedSection = (app: App) =>
  card(app)
    .locator('section')
    .filter({ has: app.page.getByRole('heading', { name: 'Likely renamed', exact: true }) })
const search = (app: App) => app.page.getByRole('searchbox', { name: 'Search entities' })
const marks = async (app: App) =>
  Object.fromEntries((await app.graph()).nodes.map((n) => [n.members?.join() ?? n.id, n.mark]))

async function hover(app: App, id: string) {
  const { x, y } = (await app.graph()).nodes.find((n) => n.id === id)!.renderedPosition
  await app.page.mouse.move(x, y, { steps: 3 })
  await expect(card(app).locator('footer')).toHaveText(id)
}

test('a likely rename is one altered node, and its card shows both full names', async ({
  app,
}, info) => {
  await open(app, info)

  expect(await marks(app)).toEqual({ 'staging.orders': 'altered', 'mart.sales_daily': 'altered' })
  const { edges } = await app.graph()
  expect(edges.map(({ source, target, mark }) => [source, target, mark])).toEqual([
    ['staging.orders', 'mart.sales_daily', null],
  ])
  await expect(panel(app)).toContainText('2 Changes')
  await expect(panel(app)).toContainText('0 Affected')
  await expect(panel(app)).toContainText('1 Change hidden')

  await hover(app, 'staging.orders')
  await expect(renamedSection(app)).toContainText('−Old value: stg.order+New value: staging.orders')
  await expect(card(app).getByRole('row').first()).toContainText('−Old value: Ann+New value: Bo')
  await expect(
    card(app).getByRole('list', { name: 'Used by' }).getByRole('button', {
      name: 'mart.sales_daily',
      exact: true,
    }),
  ).toBeEnabled()
  expect(app.errors).toEqual([])
})

test("a renamed entity's altered properties make others Affected without the filter", async ({
  app,
}, info) => {
  await open(app, info)
  await panel(app).getByRole('switch', { name: 'Structure only' }).click()

  await expect
    .poll(() => marks(app))
    .toEqual({
      'staging.orders': 'altered',
      'mart.sales_daily': 'altered',
      'dash.sales': null,
    })
  await expect(panel(app)).toContainText('3 Changes')
  await expect(panel(app)).toContainText('1 Affected')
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
    await expect
      .poll(async () =>
        (await app.graph()).nodes.filter((n) => n.classes.includes('selected')).map((n) => n.id),
      )
      .toEqual(['staging.orders'])
  }
  await find()

  await app.page.getByRole('button', { name: 'Show the full graph' }).click()
  await expect.poll(async () => Object.keys(await marks(app))).toHaveLength(4)
  await find()
  await app.page.mouse.move(700, 790)
  await hover(app, 'staging.orders')
  await expect(renamedSection(app)).toContainText('stg.order')
  // The card's links lead to renamed entities by their new names.
  await card(app).getByRole('button', { name: 'mart.sales_daily', exact: true }).click()
  await expect
    .poll(async () =>
      (await app.graph()).nodes.filter((n) => n.classes.includes('selected')).map((n) => n.id),
    )
    .toEqual(['mart.sales_daily'])
})
