import type { TestInfo } from '@playwright/test'
import { comparisonPanel, entityCard, selected } from './support/comparison'
import { documentText, type Entities } from './support/doc'
import { expect, test, type App } from './support/fixtures'
import { comparisonArtifact, injectedArtifact } from './support/inject'
import { nodeIds } from './support/queries'

const BEFORE: Entities = {
  'raw.kept': {},
  'raw.legacy': {},
  'raw.lapsed': { description: 'Was listed', owner: 'Ann' },
  'stg.orders': {
    dependencies: ['raw.kept', 'raw.legacy', 'raw.lapsed', 'raw.listed'],
    description: 'Orders, daily',
    kept: 'same',
    owner: { team: 'data', site: 'Leeds' },
    dropped: ['x', 'y'],
  },
  'mart.sales': { dependencies: ['stg.orders'], description: 'All sales', tier: 1 },
  'mart.retired': { dependencies: ['stg.orders'], description: 'Old report', owner: 'Bo' },
}
const AFTER: Entities = {
  'raw.kept': {},
  'raw.legacy': {},
  'raw.listed': { description: 'Now listed', owner: 'Cy' },
  'raw.fresh': { description: 'New source', owner: 'Di' },
  'stg.orders': {
    dependencies: ['raw.kept', 'raw.lapsed', 'raw.listed', 'raw.fresh'],
    description: 'Orders, hourly',
    kept: 'same',
    owner: { team: 'sales', site: 'Leeds' },
    docs: 'https://example.com/orders',
  },
  'mart.sales': { dependencies: ['stg.orders'], description: 'All sales', tier: 1 },
}

const open = (app: App, info: TestInfo, before = BEFORE, after = AFTER) =>
  app.open(
    comparisonArtifact(info, 'card.html', {
      before: documentText(before),
      after: documentText(after),
    }),
  )

const section = (app: App, name: string) =>
  entityCard(app)
    .locator('section')
    .filter({ has: app.page.getByRole('heading', { name, exact: true }) })
const row = (app: App, key: string) =>
  entityCard(app)
    .getByRole('row')
    .filter({ has: app.page.getByRole('rowheader', { name: key, exact: true }) })
/** Each link's accessible name: the entity's name, then any mark. */
const links = (app: App, list: string) =>
  entityCard(app)
    .getByRole('list', { name: list })
    .getByRole('button')
    .evaluateAll((buttons) => buttons.map((button) => button.getAttribute('aria-label')))

/** Hovers an entity, after closing the card in case it covers the entity. */
async function hover(app: App, id: string) {
  const { page } = app
  if (await entityCard(app).isVisible()) {
    await entityCard(app).getByRole('button', { name: 'Close card' }).click()
  }
  const { x, y } = (await app.graph()).nodes.find((n) => n.id === id)!.renderedPosition
  await page.mouse.move(x, y, { steps: 3 })
  await expect(entityCard(app).locator('footer')).toHaveText(id)
}

const showEverything = (app: App) =>
  app.page.getByRole('switch', { name: 'Structure only' }).click()

test("a changed entity's card shows old and new values, the altered ones first", async ({
  app,
}, info) => {
  await open(app, info)
  await hover(app, 'stg.orders')

  await expect(entityCard(app).locator('header')).toContainText('Altered')
  // Its description, its properties, and a Dependency gained and one lost.
  await expect(entityCard(app).locator('header')).toContainText('4 Changes')
  await expect(entityCard(app).locator('header')).toContainText('affects 1 entity')
  await expect(section(app, 'Description')).toContainText(
    '−Old value: Orders, daily+New value: Orders, hourly',
  )
  await expect(entityCard(app).getByRole('rowheader')).toHaveText([
    'owner.team',
    'docs',
    'dropped',
    'kept',
    'owner.site',
  ])
  await expect(row(app, 'owner.team').getByRole('cell')).toHaveText(
    '−Old value: data+New value: sales',
  )
  await expect(row(app, 'docs').getByRole('cell')).toHaveText('+Added: https://example.com/orders')
  await expect(row(app, 'docs').getByRole('link')).toBeVisible()
  await expect(row(app, 'dropped').getByRole('cell')).toHaveText('−Removed: xy')
  await expect(row(app, 'dropped').getByRole('listitem')).toHaveText(['x', 'y'])
  await expect(row(app, 'kept').getByRole('cell')).toHaveText('same')

  expect(await links(app, 'Depends on')).toEqual([
    'raw.fresh, added',
    'raw.legacy, removed',
    'raw.kept',
    'raw.lapsed',
    'raw.listed',
  ])
  expect(await links(app, 'Used by')).toEqual(['mart.retired, removed', 'mart.sales'])
  await expect(entityCard(app).getByRole('button', { name: 'Edit entity' })).toHaveCount(0)
  expect(app.errors).toEqual([])
})

test('cards of removed and added entities show what they had or have', async ({ app }, info) => {
  await open(app, info)
  await hover(app, 'mart.retired')
  await expect(entityCard(app).locator('header')).toContainText('Removed')
  await expect(entityCard(app).locator('header')).toContainText('2 Changes')
  await expect(entityCard(app).locator('header')).toContainText('affects 0 entities')
  await expect(section(app, 'Description')).toContainText('Old report')
  await expect(row(app, 'owner').getByRole('cell')).toHaveText('Bo')
  expect(await links(app, 'Depends on')).toEqual(['stg.orders, removed'])

  await hover(app, 'raw.fresh')
  await expect(entityCard(app).locator('header')).toContainText('Added')
  await expect(entityCard(app).locator('header')).toContainText('1 Change ·')
  await expect(row(app, 'owner').getByRole('cell')).toHaveText('Di')
  expect(await links(app, 'Used by')).toEqual(['stg.orders, added'])
})

test("an Affected entity's card lists the changed entities it is Downstream of", async ({
  app,
}, info) => {
  await open(app, info)
  const group = (await app.graph()).nodes.find((n) => n.members?.join() === 'mart.sales')!
  await app.page.mouse.click(group.renderedPosition.x, group.renderedPosition.y)
  await expect.poll(() => nodeIds(app)).toContain('mart.sales')
  await app.page.mouse.move(700, 790)
  await hover(app, 'mart.sales')

  await expect(entityCard(app).locator('header')).toContainText('Affected')
  // In the order of the new version, and only those whose Changes could matter to it.
  expect(await links(app, 'Downstream of')).toEqual(['raw.fresh, added', 'stg.orders, altered'])
  await expect(section(app, 'Description')).toContainText('All sales')
  await expect(row(app, 'tier').getByRole('cell')).toHaveText('1')

  await entityCard(app).getByRole('button', { name: 'stg.orders, altered' }).first().click()
  await expect.poll(() => selected(app)).toEqual(['stg.orders'])
})

test("an unchanged entity's card has no marks of its own", async ({ app }, info) => {
  await open(app, info)
  await hover(app, 'raw.legacy')

  await expect(entityCard(app).locator('header')).toContainText('Unchanged')
  await expect(section(app, 'Downstream of')).toHaveCount(0)
  expect(await links(app, 'Used by')).toEqual(['stg.orders, removed'])
})

test('cards show entities that became documented or undocumented', async ({ app }, info) => {
  await open(app, info)
  await showEverything(app)
  await expect.poll(() => nodeIds(app)).toContain('raw.listed')

  await hover(app, 'raw.listed')
  await expect(entityCard(app).locator('header')).toContainText('1 Change ·')
  await expect(section(app, 'Documentation')).toContainText(
    '−Old value: Undocumented+New value: Documented',
  )
  await expect(section(app, 'Description')).toContainText('+Added: Now listed')
  await expect(row(app, 'owner').getByRole('cell')).toHaveText('+Added: Cy')

  await hover(app, 'raw.lapsed')
  await expect(section(app, 'Documentation')).toContainText(
    '−Old value: Documented+New value: Undocumented',
  )
  await expect(section(app, 'Description')).toContainText('−Removed: Was listed')
  await expect(row(app, 'owner').getByRole('cell')).toHaveText('−Removed: Ann')
})

test('cards show the differences that Structure only hides from the graph', async ({
  app,
}, info) => {
  // On the graph only because of the Dependency it gains, `src.up` is otherwise unmarked.
  const before: Entities = { 'src.up': { owner: 'Ann' }, 'mart.end': {} }
  await open(app, info, before, {
    'src.up': { owner: 'Bo' },
    'mart.end': { dependencies: ['src.up'] },
  })
  const node = (await app.graph()).nodes.find((n) => n.id === 'src.up')!
  expect(node).toMatchObject({ mark: null, muted: true })

  await hover(app, 'src.up')
  await expect(entityCard(app).locator('header')).toContainText('Altered')
  await expect(row(app, 'owner').getByRole('cell')).toHaveText('−Old value: Ann+New value: Bo')
})

test('what a card says about Downstream follows Structure only', async ({ app }, info) => {
  const user = { dependencies: ['src.s'] }
  await open(
    app,
    info,
    { 'raw.up': {}, 'src.s': {}, 'mart.x': { ...user, description: 'Old' } },
    {
      'raw.up': {},
      'src.s': { dependencies: ['raw.up'] },
      'mart.x': { ...user, description: 'New' },
    },
  )
  await expect(comparisonPanel(app)).toContainText('1 Affected')
  await hover(app, 'src.s')
  await expect(entityCard(app).locator('header')).toContainText('affects 1 entity')

  await showEverything(app)
  await expect(comparisonPanel(app)).toContainText('0 Affected')
  await expect(entityCard(app).locator('header')).toContainText('affects 0 entities')
})

test('the same card shows on the full graph', async ({ app }, info) => {
  await open(app, info)
  await app.page.getByRole('button', { name: 'Show the full graph' }).click()
  await expect.poll(() => nodeIds(app)).toContain('mart.sales')
  await hover(app, 'stg.orders')

  await expect(entityCard(app).locator('header')).toContainText('4 Changes')
  // Removed, so it isn't there to go to.
  await expect(
    entityCard(app).getByRole('button', { name: 'mart.retired, removed' }),
  ).toBeDisabled()
})

test('long and nested values stay inside the card', async ({ app }, info) => {
  const long = (end: string) => `SELECT_${'a_very_long_column_name_'.repeat(12)}${end}`
  const entry = (end: string) => ({
    description: `${long(end)} ${'and more words '.repeat(60)}`,
    query: long(end),
    ['key_'.repeat(20)]: end,
    checks: [{ rule: long(end), at: [1, 2, { deep: end }] }],
  })
  await open(app, info, { 'src.wide': entry('x') }, { 'src.wide': entry('y') })
  await showEverything(app)
  await expect.poll(async () => (await app.graph()).nodes).toHaveLength(1)
  await hover(app, 'src.wide')

  await expect(row(app, 'query').getByRole('cell')).toContainText('New value')
  const outside = await entityCard(app).evaluate((aside) => {
    const { right } = aside.getBoundingClientRect()
    return [...aside.querySelectorAll('*')]
      .filter((element) => element.getBoundingClientRect().right > right)
      .map((element) => element.textContent)
  })
  expect(outside).toEqual([])
})

test('an ordinary file has the ordinary card', async ({ app }, info) => {
  await app.open(injectedArtifact(info, 'ordinary.html', documentText(AFTER)))
  await hover(app, 'stg.orders')

  await expect(entityCard(app).locator('header')).toHaveText('stgorders')
  await expect(section(app, 'Description')).toHaveText('DescriptionOrders, hourly')
  await expect(entityCard(app).getByRole('rowheader')).toHaveText([
    'kept',
    'owner.team',
    'owner.site',
    'docs',
  ])
  expect(await links(app, 'Depends on')).toEqual([
    'raw.kept',
    'raw.lapsed',
    'raw.listed',
    'raw.fresh',
  ])
  await expect(entityCard(app).getByRole('button', { name: 'Edit entity' })).toBeVisible()
})
