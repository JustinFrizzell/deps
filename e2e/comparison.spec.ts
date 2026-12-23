import { dropFiles } from './support/dropFile'
import { expect, test, type App } from './support/fixtures'
import { comparisonArtifact, injectedArtifact } from './support/inject'
import { localEdits, nodeIds } from './support/queries'

const text = (entities: Record<string, string[]>, extra: object = {}) =>
  JSON.stringify({
    entities: Object.entries(entities).map(([name, dependencies]) => ({ name, dependencies })),
    ...extra,
  })

const BEFORE = text({
  'raw.orders': [],
  'raw.legacy': [],
  'raw.unrelated': [],
  'stg.orders': ['raw.orders', 'raw.legacy'],
  'mart.sales': ['stg.orders'],
  'mart.retired': ['stg.orders'],
})
const AFTER = text({
  'raw.orders': [],
  'raw.legacy': [],
  'raw.unrelated': [],
  'raw.returns': [],
  'stg.orders': ['raw.orders', 'raw.returns'],
  'mart.sales': ['stg.orders'],
})

const comparisonPanel = (app: App) => app.page.getByRole('region', { name: 'Comparison' })

/** Each drawn entity with its mark, or "muted". */
const drawnEntities = async (app: App) =>
  Object.fromEntries(
    (await app.graph()).nodes.map((n) => [n.id, n.mark ?? (n.muted ? 'muted' : 'unmarked')]),
  )
const drawnDependencies = async (app: App) =>
  Object.fromEntries(
    (await app.graph()).edges.map((e) => [`${e.source}->${e.target}`, `${e.mark} ${e.label}`]),
  )

test('a file with both Documents opens into the Comparison, offline', async ({ app }, info) => {
  await app.open(comparisonArtifact(info, 'comparison.html', { before: BEFORE, after: AFTER }))

  expect(await drawnEntities(app)).toEqual({
    'raw.legacy': 'muted',
    'raw.returns': 'added',
    'stg.orders': 'altered',
    'mart.retired': 'removed',
  })
  expect(await drawnDependencies(app)).toEqual({
    'raw.returns->stg.orders': 'added +',
    'raw.legacy->stg.orders': 'removed −',
    'stg.orders->mart.retired': 'removed −',
  })
  await expect(comparisonPanel(app)).toContainText('5 Changes')
  for (const name of ['Added', 'Removed', 'Altered']) {
    await expect(comparisonPanel(app).getByRole('listitem').filter({ hasText: name })).toBeVisible()
  }
  expect(app.networkRequests).toEqual([])
  expect(app.errors).toEqual([])
})

const clickEntity = async (app: App, id: string) => {
  const node = (await app.graph()).nodes.find((n) => n.id === id)!
  await app.page.mouse.click(node.renderedPosition.x, node.renderedPosition.y)
}
const controls = (app: App) => app.page.getByRole('toolbar', { name: 'Canvas controls' })
const traceToggle = (app: App, name: string) => controls(app).getByRole('radio', { name })
const search = (app: App) => app.page.getByRole('searchbox', { name: 'Search entities' })
const card = (app: App) => app.page.getByRole('complementary', { name: 'Entity details' })
const unfaded = async (app: App) =>
  (await app.graph()).nodes
    .filter((n) => !n.classes.includes('faded'))
    .map((n) => n.id)
    .sort()

test('text that could break out of the script blocks survives in both Documents', async ({
  app,
}, info) => {
  const url = comparisonArtifact(info, 'markup.html', {
    before: text({ '</script><b>$&': [], '/*DEPS_DATA*/': [] }),
    after: text({ "</script>$'": [], '/*DEPS_BEFORE_DATA*/': [] }),
  })
  await app.open(url)

  expect(await drawnEntities(app)).toEqual({
    '</script><b>$&': 'removed',
    '/*DEPS_DATA*/': 'removed',
    "</script>$'": 'added',
    '/*DEPS_BEFORE_DATA*/': 'added',
  })
  expect(app.errors).toEqual([])
})

test('a file with only one Document is an ordinary viewer', async ({ app }, info) => {
  const buttons = ['Edit data', 'Settings', 'File']
  const url = injectedArtifact(info, 'one.html', AFTER)
  await app.open(url)

  expect(await nodeIds(app)).toHaveLength(6)
  expect((await app.graph()).nodes.every((n) => n.mark === null && !n.muted)).toBe(true)
  await expect(comparisonPanel(app)).toHaveCount(0)
  for (const name of buttons) {
    await expect(app.page.getByRole('button', { name, exact: true })).toBeVisible()
  }
})

test('a reversed Dependency shows as one removed and one added, and can be traced', async ({
  app,
}, info) => {
  await app.open(
    comparisonArtifact(info, 'reversed.html', {
      before: text({ a: [], b: ['a'], c: ['b'] }),
      after: text({ a: ['b'], b: [], c: ['b'] }),
    }),
  )

  expect(await drawnEntities(app)).toEqual({ a: 'altered', b: 'altered' })
  expect(await drawnDependencies(app)).toEqual({ 'b->a': 'added +', 'a->b': 'removed −' })
  await expect(comparisonPanel(app)).toContainText('2 Changes')

  await clickEntity(app, 'a')
  for (const name of ['Upstream', 'Downstream', 'Both directions', 'All connected']) {
    await traceToggle(app, name).click()
    await expect
      .poll(async () => (await app.graph()).edges.filter((e) => e.classes.includes('traced')))
      .toHaveLength(2)
  }
  expect(app.errors).toEqual([])
})

test('formatting, ordering and Settings are not Changes', async ({ app }, info) => {
  const before = text({ a: [], b: [], c: ['a', 'b'] })
  const after = JSON.stringify(
    {
      settings: { fileExtensions: ['.csv'] },
      entities: [
        { dependencies: ['b', 'a'], name: 'c' },
        { name: 'b', dependencies: [] },
        { name: 'a', dependencies: [] },
        { name: 'only.change', dependencies: [] },
      ],
    },
    null,
    4,
  )
  await app.open(comparisonArtifact(info, 'same.html', { before, after }))

  expect(await drawnEntities(app)).toEqual({ 'only.change': 'added' })
  await expect(comparisonPanel(app).getByRole('heading')).toHaveText('1 Change')
})

test('a Comparison is read-only', async ({ app }, info) => {
  await app.open(comparisonArtifact(info, 'read-only.html', { before: BEFORE, after: AFTER }))
  const { page } = app

  for (const name of ['Edit data', 'Settings', 'File']) {
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0)
  }

  await clickEntity(app, 'stg.orders')
  await expect(card(app)).toContainText('stg.orders')
  await expect(card(app).getByRole('button', { name: 'Edit entity' })).toHaveCount(0)
  await expect(card(app).getByRole('button', { name: 'Pin card' })).toBeVisible()

  const { renderedPosition } = (await app.graph()).nodes.find((n) => n.id === 'stg.orders')!
  await page.mouse.click(renderedPosition.x, renderedPosition.y, { button: 'right' })
  await page.mouse.click(300, 600, { button: 'right' })
  await expect(page.getByRole('menu')).toHaveCount(0)

  const drawn = await drawnEntities(app)
  // Prevented, or the browser would leave the Comparison for the file.
  expect(await dropFiles(page, [{ name: 'other.json', text: text({ other: [] }) }])).toBe(true)
  await expect(page.getByText('Drop a file to open it')).toHaveCount(0)
  expect(await drawnEntities(app)).toEqual(drawn)
})

test('Local edits are neither shown nor changed, but the theme is saved', async ({ app }, info) => {
  const { page } = app
  const savedEdits = () =>
    page.evaluate(() =>
      Object.entries(localStorage)
        .filter(([key]) => key.includes('local-edits'))
        .sort(),
    )
  // The same URL and "after" Document, so these would be this file's Local edits.
  await app.open(injectedArtifact(info, 'pull-request.html', AFTER))
  await app.apply(text({ 'my.edit': [] }))
  await expect(localEdits(page)).toBeVisible()
  const saved = await savedEdits()
  expect(saved).not.toEqual([])

  const url = comparisonArtifact(info, 'pull-request.html', { before: BEFORE, after: AFTER })
  await app.open(url)
  expect(await drawnEntities(app)).toMatchObject({ 'raw.returns': 'added' })
  await expect(localEdits(page)).toHaveCount(0)

  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await app.open(url)
  await expect(page.locator('html')).toHaveClass(/dark/)
  expect(await savedEdits()).toEqual(saved)
})

test('Search, Trace modes, Focus and zoom work on the condensed graph', async ({ app }, info) => {
  await app.open(comparisonArtifact(info, 'explore.html', { before: BEFORE, after: AFTER }))
  const { page } = app

  await search(app).fill('orders')
  await expect(page.getByRole('list', { name: 'Search results' })).toContainText('orders')
  await expect.poll(() => unfaded(app)).toEqual(['stg.orders'])
  await search(app).press('Enter')

  await traceToggle(app, 'Downstream').click()
  await expect.poll(() => unfaded(app)).toEqual(['mart.retired', 'stg.orders'])
  await controls(app).getByRole('button', { name: 'Focus' }).click()
  await expect
    .poll(() => drawnEntities(app))
    .toEqual({ 'stg.orders': 'altered', 'mart.retired': 'removed' })
  await expect(page.getByRole('region', { name: 'Focus' })).toContainText('2 of 4')
  await page.getByRole('button', { name: 'Exit focus' }).click()
  await expect.poll(() => nodeIds(app)).toHaveLength(4)

  const { zoom } = await app.graph()
  await controls(app).getByRole('button', { name: 'Zoom in' }).click()
  await expect.poll(async () => (await app.graph()).zoom).toBeGreaterThan(zoom)
})

test('the "after" Settings apply, and marks keep the Palette colour stripe', async ({
  app,
}, info) => {
  const rule = (colour: string) => ({ colourRules: [{ colour, match: 'raw.', enabled: true }] })
  await app.open(
    comparisonArtifact(info, 'settings.html', {
      before: text({ 'raw.old': [], 'raw.kept': [] }, { settings: rule('purple') }),
      after: text(
        { 'raw.kept': [], 'raw.new': [], 'load.csvx': ['raw.kept'] },
        { settings: { ...rule('gold'), fileExtensions: ['.csvx'] } },
      ),
    }),
  )

  const stripes = async () =>
    Object.fromEntries((await app.graph()).nodes.map((n) => [n.id, [n.colour, n.colours.stripe]]))
  const gold = ['gold', 'rgb(199, 154, 18)']
  expect(await stripes()).toMatchObject({ 'raw.old': gold, 'raw.kept': gold, 'raw.new': gold })
  expect((await app.graph()).nodes.map((n) => n.label)).toContain('load.csvx')

  await app.page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await expect.poll(stripes).toMatchObject({ 'raw.old': ['gold', 'rgb(232, 189, 58)'] })
  expect(await drawnEntities(app)).toMatchObject({ 'raw.old': 'removed', 'raw.new': 'added' })
})

test('cards show an entity as in the newest version that has it', async ({ app }, info) => {
  await app.open(comparisonArtifact(info, 'cards.html', { before: BEFORE, after: AFTER }))

  await clickEntity(app, 'mart.retired')
  await expect(card(app)).toContainText('retired')
  await expect(card(app)).not.toContainText('undocumented')
  await expect(card(app).getByRole('button', { name: 'stg.orders' })).toBeEnabled()

  await card(app).getByRole('button', { name: 'Close card' }).click()
  await clickEntity(app, 'stg.orders')
  await expect(card(app).getByRole('list', { name: 'Depends on' })).toHaveText(/orders.*returns/)
  // Not drawn, so there is nothing to centre on.
  await expect(card(app).getByRole('button', { name: 'raw.orders' })).toBeDisabled()
})
