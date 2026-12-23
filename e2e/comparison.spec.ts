import { dropFiles } from './support/dropFile'
import { expect, test, type App } from './support/fixtures'
import { comparisonArtifact, injectedArtifact } from './support/inject'
import type { NodeSnapshot } from '../src/graph/testHandle'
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

/** An entity's name, or a collapsed group's as "[members]". */
const nameOf = ({ id, members }: NodeSnapshot) => (members ? `[${members.join()}]` : id)

/** Each drawn entity with its mark, or "muted", and each collapsed group with its label. */
const drawnEntities = async (app: App) =>
  Object.fromEntries(
    (await app.graph()).nodes.map((n) => [
      nameOf(n),
      n.members ? n.label : (n.mark ?? (n.muted ? 'muted' : 'unmarked')),
    ]),
  )
const drawnDependencies = async (app: App) => {
  const { nodes, edges } = await app.graph()
  const names = new Map(nodes.map((n) => [n.id, nameOf(n)]))
  return Object.fromEntries(
    edges.map((e) => [
      `${names.get(e.source)}->${names.get(e.target)}`,
      e.mark ? `${e.mark} ${e.label}` : 'unmarked',
    ]),
  )
}

test('a file with both Documents opens into the Comparison, offline', async ({ app }, info) => {
  await app.open(comparisonArtifact(info, 'comparison.html', { before: BEFORE, after: AFTER }))

  expect(await drawnEntities(app)).toEqual({
    'raw.legacy': 'muted',
    'raw.returns': 'added',
    'stg.orders': 'altered',
    'mart.retired': 'removed',
    '[mart.sales]': '1 Affected',
  })
  expect(await drawnDependencies(app)).toEqual({
    'raw.returns->stg.orders': 'added +',
    'raw.legacy->stg.orders': 'removed −',
    'stg.orders->mart.retired': 'removed −',
    'stg.orders->[mart.sales]': 'unmarked',
  })
  await expect(comparisonPanel(app)).toContainText('5 Changes')
  await expect(comparisonPanel(app)).toContainText('1 Affected')
  for (const name of ['Added', 'Removed', 'Altered']) {
    await expect(comparisonPanel(app).getByRole('listitem').filter({ hasText: name })).toBeVisible()
  }
  expect(app.networkRequests).toEqual([])
  expect(app.errors).toEqual([])
})

const clickEntity = async (app: App, id: string) => {
  const node = (await app.graph()).nodes.find((n) => nameOf(n) === id)!
  await app.page.mouse.click(node.renderedPosition.x, node.renderedPosition.y)
}
const controls = (app: App) => app.page.getByRole('toolbar', { name: 'Canvas controls' })
const traceToggle = (app: App, name: string) => controls(app).getByRole('radio', { name })
const search = (app: App) => app.page.getByRole('searchbox', { name: 'Search entities' })
const card = (app: App) => app.page.getByRole('complementary', { name: 'Entity details' })
const unfaded = async (app: App) =>
  (await app.graph()).nodes
    .filter((n) => !n.classes.includes('faded'))
    .map(nameOf)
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

  expect(await drawnEntities(app)).toEqual({ a: 'altered', b: 'altered', '[c]': '1 Affected' })
  expect(await drawnDependencies(app)).toEqual({
    'b->a': 'added +',
    'a->b': 'removed −',
    'b->[c]': 'unmarked',
  })
  await expect(comparisonPanel(app)).toContainText('2 Changes')

  await clickEntity(app, 'a')
  for (const name of ['Upstream', 'Downstream', 'Both directions', 'All connected']) {
    await traceToggle(app, name).click()
    await expect
      .poll(async () => (await app.graph()).edges.filter((e) => e.classes.includes('traced')))
      .toHaveLength(name === 'Upstream' ? 2 : 3)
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

/** Checks that nothing offers editing, for any `entity` drawn, and that dropped files are ignored. */
const expectReadOnly = async (app: App, entity: string) => {
  const { page } = app

  for (const name of ['Edit data', 'Settings']) {
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0)
  }

  await clickEntity(app, entity)
  await expect(card(app)).toContainText(entity)
  await expect(card(app).getByRole('button', { name: 'Edit entity' })).toHaveCount(0)
  await expect(card(app).getByRole('button', { name: 'Pin card' })).toBeVisible()

  const { renderedPosition } = (await app.graph()).nodes.find((n) => n.id === entity)!
  await page.mouse.click(renderedPosition.x, renderedPosition.y, { button: 'right' })
  await page.mouse.click(300, 600, { button: 'right' })
  await expect(page.getByRole('menu')).toHaveCount(0)

  const drawn = await drawnEntities(app)
  // Prevented, or the browser would leave the Comparison for the file.
  expect(await dropFiles(page, [{ name: 'other.json', text: text({ other: [] }) }])).toBe(true)
  await expect(page.getByText('Drop a file to open it')).toHaveCount(0)
  expect(await drawnEntities(app)).toEqual(drawn)
}

test('a Comparison is read-only', async ({ app }, info) => {
  await app.open(comparisonArtifact(info, 'read-only.html', { before: BEFORE, after: AFTER }))
  await expectReadOnly(app, 'stg.orders')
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
  await expect.poll(() => unfaded(app)).toEqual(['[mart.sales]', 'mart.retired', 'stg.orders'])
  await controls(app).getByRole('button', { name: 'Focus' }).click()
  await expect
    .poll(() => drawnEntities(app))
    .toEqual({
      'stg.orders': 'altered',
      'mart.retired': 'removed',
      '[mart.sales]': '1 Affected',
    })
  await expect(page.getByRole('region', { name: 'Focus' })).toContainText('3 of 5')
  await page.getByRole('button', { name: 'Exit focus' }).click()
  await expect.poll(() => nodeIds(app)).toHaveLength(5)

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
  await expect(card(app).getByRole('button', { name: 'stg.orders, removed' })).toBeEnabled()

  await card(app).getByRole('button', { name: 'Close card' }).click()
  await clickEntity(app, 'stg.orders')
  await expect(card(app).getByRole('list', { name: 'Depends on' })).toHaveText(/returns.*orders/)
  // Not drawn, so there is nothing to centre on.
  await expect(card(app).getByRole('button', { name: 'raw.orders' })).toBeDisabled()
})

const showFullGraph = (app: App) =>
  comparisonPanel(app).getByRole('button', { name: 'Show the full graph' })
const backToComparison = (app: App) =>
  comparisonPanel(app).getByRole('button', { name: 'Back to the Comparison' })

/** Whether every drawn entity is inside the window. */
const allInView = async (app: App) => {
  const { width, height } = app.page.viewportSize()!
  return (await app.graph()).nodes.every(({ renderedPosition: { x, y } }) => {
    return x > 0 && x < width && y > 0 && y < height
  })
}

test('one button switches to the full "after" graph and back', async ({ app }, info) => {
  // What the normal viewer draws for the "after" Document.
  await app.open(injectedArtifact(info, 'after.html', AFTER))
  const { nodes, edges } = await app.graph()

  await app.open(comparisonArtifact(info, 'full.html', { before: BEFORE, after: AFTER }))
  const condensed = await app.graph()
  await showFullGraph(app).click()
  await expect.poll(async () => (await app.graph()).nodes).toEqual(nodes)
  expect((await app.graph()).edges).toEqual(edges)
  await expect(comparisonPanel(app).getByRole('list', { name: 'Legend' })).toHaveCount(0)

  // Drags the graph out of view, so returning has to fit it again.
  const { page } = app
  for (let i = 0; i < 2; i++) {
    await page.mouse.move(100, 650)
    await page.mouse.down()
    await page.mouse.move(1200, 650, { steps: 5 })
    await page.mouse.up()
  }
  expect(await allInView(app)).toBe(false)

  await backToComparison(app).click()
  await expect.poll(() => app.graph()).toEqual(condensed)
  expect(await allInView(app)).toBe(true)
  await expect(comparisonPanel(app).getByRole('list', { name: 'Legend' })).toBeVisible()
  await expect(showFullGraph(app)).toBeVisible()
  expect(app.networkRequests).toEqual([])
  expect(app.errors).toEqual([])
})

test('the full graph is read-only', async ({ app }, info) => {
  const url = comparisonArtifact(info, 'full-read-only.html', { before: BEFORE, after: AFTER })
  await app.open(url)
  await showFullGraph(app).click()
  await expect.poll(() => nodeIds(app)).toHaveLength(6)
  await expectReadOnly(app, 'raw.unrelated')
})

test('Search, Trace modes, Focus and the Detail card work on the full graph', async ({
  app,
}, info) => {
  await app.open(comparisonArtifact(info, 'full-explore.html', { before: BEFORE, after: AFTER }))
  const { page } = app
  await showFullGraph(app).click()
  await expect.poll(() => nodeIds(app)).toHaveLength(6)

  // Unchanged, so only drawn on the full graph.
  await search(app).fill('raw.orders')
  await search(app).press('Enter')
  await traceToggle(app, 'Downstream').click()
  const downstream = ['mart.sales', 'raw.orders', 'stg.orders']
  await expect.poll(() => unfaded(app)).toEqual(downstream)
  await controls(app).getByRole('button', { name: 'Focus' }).click()
  await expect.poll(() => nodeIds(app)).toEqual(downstream)
  await expect(page.getByRole('region', { name: 'Focus' })).toContainText('3 of 6')

  await clickEntity(app, 'stg.orders')
  await expect(card(app).getByRole('list', { name: 'Depends on' })).toHaveText(/returns.*orders/)
  await card(app).getByRole('button', { name: 'raw.returns, added' }).first().click()
  await expect.poll(() => nodeIds(app)).toHaveLength(6)

  await controls(app).getByRole('button', { name: 'Focus' }).click()
  await expect.poll(() => nodeIds(app)).toEqual(['mart.sales', 'raw.returns', 'stg.orders'])
  await backToComparison(app).click()
  await expect.poll(() => nodeIds(app)).toHaveLength(5)
  await expect(page.getByRole('region', { name: 'Focus' })).toHaveCount(0)
})

test('switching keeps the selection and card only for an entity in both graphs', async ({
  app,
}, info) => {
  await app.open(comparisonArtifact(info, 'full-card.html', { before: BEFORE, after: AFTER }))
  const selected = async () =>
    (await app.graph()).nodes.filter((n) => n.outlineWidth > 0).map((n) => n.id)

  await clickEntity(app, 'stg.orders')
  await card(app).getByRole('button', { name: 'Pin card' }).click()
  await showFullGraph(app).click()
  await expect.poll(() => nodeIds(app)).toHaveLength(6)
  expect(await selected()).toEqual(['stg.orders'])
  await expect(card(app).getByRole('heading', { level: 2 })).toHaveText('orders')

  // Not in the Comparison.
  await card(app).getByRole('button', { name: 'Pin card' }).click()
  await clickEntity(app, 'raw.unrelated')
  await expect(card(app).getByRole('heading', { level: 2 })).toHaveText('unrelated')
  await backToComparison(app).click()
  await expect.poll(() => nodeIds(app)).toHaveLength(5)
  expect(await selected()).toEqual([])
  await expect(card(app)).toHaveCount(0)

  // Not in the "after" version.
  await clickEntity(app, 'mart.retired')
  await expect(card(app).getByRole('heading', { level: 2 })).toHaveText('retired')
  await showFullGraph(app).click()
  await expect.poll(() => nodeIds(app)).toHaveLength(6)
  await expect(card(app)).toHaveCount(0)
})

const collapseAll = (app: App) => comparisonPanel(app).getByRole('button', { name: 'Collapse all' })
const selected = async (app: App) =>
  (await app.graph()).nodes.filter((n) => n.outlineWidth > 0).map((n) => n.id)
const cardHeading = (app: App) => card(app).getByRole('heading', { level: 2 })

/** `a` and `b` gain a Dependency on `up`. Both reach the "mart." entities; only `a` the "stg." ones. */
const GROUPS_BEFORE = {
  'raw.up': [],
  'src.a': [],
  'src.b': [],
  'stg.one': ['src.a'],
  'stg.two': ['stg.one', 'src.a'],
  'mart.both': ['stg.two', 'src.b'],
  'mart.end': ['mart.both'],
}
const GROUPS = {
  before: text(GROUPS_BEFORE),
  after: text({ ...GROUPS_BEFORE, 'src.a': ['raw.up'], 'src.b': ['raw.up'] }),
}
const COLLAPSED = {
  'raw.up': 'muted',
  'src.a': 'altered',
  'src.b': 'altered',
  '[stg.one,stg.two]': '2 Affected',
  '[mart.both,mart.end]': '2 Affected',
}

test('groups of Affected entities expand in place, and one button collapses them', async ({
  app,
}, info) => {
  await app.open(comparisonArtifact(info, 'groups.html', GROUPS))

  expect(await drawnEntities(app)).toEqual(COLLAPSED)
  expect(await drawnDependencies(app)).toEqual({
    'raw.up->src.a': 'added +',
    'raw.up->src.b': 'added +',
    'src.a->[stg.one,stg.two]': 'unmarked',
    'src.a->[mart.both,mart.end]': 'unmarked',
    'src.b->[mart.both,mart.end]': 'unmarked',
  })
  await expect(comparisonPanel(app)).toContainText('4 Affected')
  await expect(collapseAll(app)).toHaveCount(0)

  await clickEntity(app, 'src.b')
  // Pinned, or it would show the groups as the pointer reaches them.
  await card(app).getByRole('button', { name: 'Pin card' }).click()
  await traceToggle(app, 'Downstream').click()
  await clickEntity(app, '[stg.one,stg.two]')
  await expect
    .poll(() => drawnEntities(app))
    .toEqual({
      'raw.up': 'muted',
      'src.a': 'altered',
      'src.b': 'altered',
      'stg.one': 'unmarked',
      'stg.two': 'unmarked',
      '[mart.both,mart.end]': '2 Affected',
    })
  // `stg.two` also depends on `src.a`, which the path through `stg.one` implies.
  expect(await drawnDependencies(app)).toEqual({
    'raw.up->src.a': 'added +',
    'raw.up->src.b': 'added +',
    'src.a->stg.one': 'unmarked',
    'stg.one->stg.two': 'unmarked',
    'stg.two->[mart.both,mart.end]': 'unmarked',
    'src.a->[mart.both,mart.end]': 'unmarked',
    'src.b->[mart.both,mart.end]': 'unmarked',
  })
  expect(await selected(app)).toEqual(['src.b'])
  expect(await unfaded(app)).toEqual(['[mart.both,mart.end]', 'src.b'])
  await expect(cardHeading(app)).toHaveText('b')

  await clickEntity(app, '[mart.both,mart.end]')
  await expect.poll(() => nodeIds(app)).toHaveLength(7)
  await collapseAll(app).click()
  await expect.poll(() => drawnEntities(app)).toEqual(COLLAPSED)
  expect(await selected(app)).toEqual(['src.b'])
  await expect(cardHeading(app)).toHaveText('b')
  await expect(collapseAll(app)).toHaveCount(0)
  expect(app.errors).toEqual([])
})

/** Whether the entity is at the centre of the window, once the animation has ended. */
const expectCentred = async (app: App, id: string) => {
  const { width, height } = app.page.viewportSize()!
  await expect
    .poll(async () => {
      const node = (await app.graph()).nodes.find((n) => n.id === id)
      if (!node) return null
      const { x, y } = node.renderedPosition
      return [Math.round(x - width / 2), Math.round(y - height / 2)].map((n) => n + 0)
    })
    .toEqual([0, 0])
}

test('search and card links reach the entities inside collapsed groups', async ({ app }, info) => {
  await app.open(comparisonArtifact(info, 'groups-search.html', GROUPS))
  const { page } = app

  await search(app).fill('mart.end')
  await expect(page.getByRole('list', { name: 'Search results' })).toHaveText(/end/)
  await expect.poll(() => unfaded(app)).toEqual(['[mart.both,mart.end]'])
  await search(app).press('Enter')
  await expectCentred(app, 'mart.end')
  expect(await selected(app)).toEqual(['mart.end'])
  // Only its own group.
  expect(await drawnEntities(app)).toMatchObject({ '[stg.one,stg.two]': '2 Affected' })

  await clickEntity(app, 'mart.both')
  await card(app).getByRole('button', { name: 'stg.two' }).click()
  await expectCentred(app, 'stg.two')
  expect(await selected(app)).toEqual(['stg.two'])

  // Groups are not entities, so an empty search lists only those.
  await search(app).click()
  await expect(page.getByText('7 entities')).toBeVisible()
})

test('Focus lasts while groups in it expand and collapse', async ({ app }, info) => {
  await app.open(comparisonArtifact(info, 'groups-focus.html', GROUPS))
  await clickEntity(app, 'src.b')
  await traceToggle(app, 'Downstream').click()
  await controls(app).getByRole('button', { name: 'Focus' }).click()
  await expect.poll(() => nodeIds(app)).toHaveLength(2)

  await clickEntity(app, '[mart.both,mart.end]')
  await expect.poll(() => nodeIds(app)).toEqual(['mart.both', 'mart.end', 'src.b'])
  await collapseAll(app).click()
  await expect
    .poll(() => drawnEntities(app))
    .toEqual({ 'src.b': 'altered', '[mart.both,mart.end]': '2 Affected' })
  await expect(app.page.getByRole('region', { name: 'Focus' })).toBeVisible()
})

test('a group is not coloured by rules that match its causes, in either theme', async ({
  app,
}, info) => {
  const settings = { colourRules: [{ colour: 'gold', match: 'src.', enabled: true }] }
  await app.open(
    comparisonArtifact(info, 'groups-colour.html', {
      before: GROUPS.before,
      after: JSON.stringify({ ...JSON.parse(GROUPS.after), settings }),
    }),
  )
  const colours = async () => {
    const { nodes } = await app.graph()
    return Object.fromEntries(nodes.map((n) => [nameOf(n), n.colour]))
  }
  const expected = { 'src.a': 'gold', 'src.b': 'gold', '[stg.one,stg.two]': null }
  expect(await colours()).toMatchObject(expected)
  await app.page.getByRole('button', { name: 'Switch to dark theme' }).click()
  expect(await colours()).toMatchObject(expected)
})

/** Selects an entity whose own card opens over it, so that a click alone doesn't reach it. */
const pickUnderCard = async (app: App, id: string) => {
  await clickEntity(app, id)
  await search(app).fill(id)
  await search(app).press('Enter')
  await search(app).blur()
}

test('the full graph and back keeps the expanded groups and the place inside one', async ({
  app,
}, info) => {
  await app.open(comparisonArtifact(info, 'groups-full.html', GROUPS))
  await clickEntity(app, '[stg.one,stg.two]')
  await expect.poll(() => nodeIds(app)).toHaveLength(6)

  await showFullGraph(app).click()
  await expect.poll(() => nodeIds(app)).toHaveLength(7)
  await expect(collapseAll(app)).toHaveCount(0)
  // Inside the group that is still collapsed in the Comparison.
  await pickUnderCard(app, 'mart.end')
  await backToComparison(app).click()
  await expect
    .poll(() => drawnEntities(app))
    .toEqual({
      'raw.up': 'muted',
      'src.a': 'altered',
      'src.b': 'altered',
      'stg.one': 'unmarked',
      'stg.two': 'unmarked',
      'mart.both': 'unmarked',
      'mart.end': 'unmarked',
    })
  expect(await selected(app)).toEqual(['mart.end'])
  await expect(cardHeading(app)).toHaveText('end')

  // Without a selection, nothing more expands, but the card stays.
  await collapseAll(app).click()
  await expect.poll(() => drawnEntities(app)).toEqual(COLLAPSED)
  await showFullGraph(app).click()
  await expect.poll(() => nodeIds(app)).toHaveLength(7)
  await pickUnderCard(app, 'mart.end')
  await app.page.keyboard.press('Escape')
  await backToComparison(app).click()
  await expect.poll(() => drawnEntities(app)).toEqual(COLLAPSED)
  await expect(cardHeading(app)).toHaveText('end')
})

const structureOnly = (app: App) =>
  comparisonPanel(app).getByRole('switch', { name: 'Structure only' })

/** `owned` has an altered property, `described` a description, and `listed` becomes documented. */
const FILTERED = {
  before: text({
    'raw.up': [],
    'raw.owned': [],
    'stg.used': ['raw.up', 'raw.owned'],
    'stg.described': ['raw.owned'],
    'mart.sales': ['stg.used'],
    'mart.stock': ['stg.described', 'raw.listed'],
  }),
  after: JSON.stringify({
    entities: [
      { name: 'raw.up', dependencies: [] },
      { name: 'raw.new', dependencies: [] },
      { name: 'raw.listed', dependencies: [], owner: 'Ann' },
      { name: 'raw.owned', dependencies: [], owner: 'Ann', tier: 1 },
      { name: 'stg.used', dependencies: ['raw.up', 'raw.owned', 'raw.new'] },
      { name: 'stg.described', dependencies: ['raw.owned'], description: 'New' },
      { name: 'mart.sales', dependencies: ['stg.used'] },
      { name: 'mart.stock', dependencies: ['stg.described', 'raw.listed'] },
    ],
  }),
}
const STRUCTURE = {
  'raw.new': 'added',
  'stg.used': 'altered',
  '[mart.sales]': '1 Affected',
}
const EVERYTHING = {
  ...STRUCTURE,
  'raw.listed': 'altered',
  'raw.owned': 'altered',
  'stg.described': 'altered',
  '[mart.stock]': '1 Affected',
}

test('Structure only hides the other Changes and says how many, by mouse or keyboard', async ({
  app,
}, info) => {
  await app.open(comparisonArtifact(info, 'filter.html', FILTERED))

  await expect(structureOnly(app)).toBeChecked()
  expect(await drawnEntities(app)).toEqual(STRUCTURE)
  await expect(comparisonPanel(app).getByRole('heading')).toHaveText('2 Changes')
  await expect(comparisonPanel(app)).toContainText('1 Affected')
  await expect(comparisonPanel(app)).toContainText('3 Changes hidden')

  await comparisonPanel(app).getByText('Structure only').click()
  await expect(structureOnly(app)).not.toBeChecked()
  await expect.poll(() => drawnEntities(app)).toEqual(EVERYTHING)
  expect(await drawnDependencies(app)).toEqual({
    'raw.new->stg.used': 'added +',
    'raw.owned->stg.used': 'unmarked',
    'stg.used->[mart.sales]': 'unmarked',
    'raw.owned->stg.described': 'unmarked',
    'raw.owned->[mart.stock]': 'unmarked',
    'stg.described->[mart.stock]': 'unmarked',
  })
  await expect(comparisonPanel(app).getByRole('heading')).toHaveText('5 Changes')
  await expect(comparisonPanel(app)).toContainText('2 Affected')
  await expect(comparisonPanel(app)).not.toContainText('hidden')

  await structureOnly(app).press('Space')
  await expect(structureOnly(app)).toBeChecked()
  await expect.poll(() => drawnEntities(app)).toEqual(STRUCTURE)
  await expect(comparisonPanel(app)).toContainText('3 Changes hidden')
  expect(app.errors).toEqual([])
})

test('the filter keeps the selection and card only for an entity that is still in the graph', async ({
  app,
}, info) => {
  await app.open(comparisonArtifact(info, 'filter-place.html', FILTERED))
  await clickEntity(app, 'stg.used')
  await structureOnly(app).click()
  await expect.poll(() => drawnEntities(app)).toEqual(EVERYTHING)
  expect(await selected(app)).toEqual(['stg.used'])
  await expect(cardHeading(app)).toHaveText('used')

  await clickEntity(app, 'stg.described')
  await structureOnly(app).click()
  await expect.poll(() => drawnEntities(app)).toEqual(STRUCTURE)
  expect(await selected(app)).toEqual([])
  await expect(card(app)).toHaveCount(0)
})

test('groups follow the filter, and the one with the Selected entity is expanded', async ({
  app,
}, info) => {
  // Hiding the new description of `mart.end` puts it back among the entities `src.a` affects.
  const after = JSON.stringify({
    entities: [
      { name: 'raw.up', dependencies: [] },
      { name: 'src.a', dependencies: ['raw.up'] },
      { name: 'mart.mid', dependencies: ['src.a'] },
      { name: 'mart.end', dependencies: ['mart.mid'], description: 'New' },
      { name: 'src.owned', dependencies: [], owner: 'Ann' },
      { name: 'stg.owned', dependencies: ['src.owned'] },
    ],
  })
  const before = text({
    'raw.up': [],
    'src.a': [],
    'mart.mid': ['src.a'],
    'mart.end': ['mart.mid'],
    'src.owned': [],
    'stg.owned': ['src.owned'],
  })
  await app.open(comparisonArtifact(info, 'filter-groups.html', { before, after }))
  expect(await drawnEntities(app)).toMatchObject({ '[mart.mid,mart.end]': '2 Affected' })

  await structureOnly(app).click()
  await expect
    .poll(() => drawnEntities(app))
    .toMatchObject({ 'mart.end': 'altered', '[mart.mid]': '1 Affected' })

  // An expanded group that the filter hides leaves nothing to collapse.
  await clickEntity(app, '[stg.owned]')
  await expect.poll(() => nodeIds(app)).toContain('stg.owned')
  await expect(collapseAll(app)).toBeVisible()
  await structureOnly(app).click()
  await expect.poll(() => nodeIds(app)).not.toContain('stg.owned')
  await expect(collapseAll(app)).toHaveCount(0)

  await structureOnly(app).click()
  await expect.poll(() => nodeIds(app)).toContain('stg.owned')
  // Not with a click, because its card opens over it.
  await search(app).fill('mart.end')
  await search(app).press('Enter')
  await expect.poll(() => selected(app)).toEqual(['mart.end'])
  await structureOnly(app).click()
  await expect
    .poll(() => drawnEntities(app))
    .toEqual({
      'raw.up': 'muted',
      'src.a': 'altered',
      'mart.mid': 'unmarked',
      'mart.end': 'unmarked',
    })
  expect(await selected(app)).toEqual(['mart.end'])
})

test('the filter lasts between the full graph and the Comparison', async ({ app }, info) => {
  await app.open(comparisonArtifact(info, 'filter-full.html', FILTERED))
  await showFullGraph(app).click()
  await expect.poll(() => nodeIds(app)).toHaveLength(8)
  await clickEntity(app, 'stg.described')

  // It only changes the totals there.
  await structureOnly(app).click()
  await expect(comparisonPanel(app).getByRole('heading')).toHaveText('5 Changes')
  expect(await nodeIds(app)).toHaveLength(8)
  expect(await selected(app)).toEqual(['stg.described'])
  await expect(cardHeading(app)).toHaveText('described')

  await backToComparison(app).click()
  await expect.poll(() => drawnEntities(app)).toEqual(EVERYTHING)
  await expect(structureOnly(app)).not.toBeChecked()
})
