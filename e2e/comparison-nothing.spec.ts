import { dropFiles } from './support/dropFile'
import { expect, test, type App } from './support/fixtures'
import { comparisonArtifact } from './support/inject'
import { nodeIds } from './support/queries'

// When a file has both Documents but no Changes to draw, or can't compare them.

const doc = (...entities: { name: string; dependencies: string[]; [key: string]: unknown }[]) =>
  JSON.stringify({ entities })
const VALID = doc(
  { name: 'raw.orders', dependencies: [] },
  { name: 'mart.sales', dependencies: ['raw.orders'] },
)

const comparisonPanel = (app: App) => app.page.getByRole('region', { name: 'Comparison' })
const message = (app: App) => app.page.getByRole('status')

/** Records text added inside a live region that was already in the page, as only that is announced. */
const recordAnnouncements = (app: App) =>
  app.page.addInitScript(() => {
    const announced: string[] = []
    Object.assign(window, { announced })
    new MutationObserver((mutations) => {
      for (const { target, addedNodes } of mutations) {
        if (!(target instanceof Element) || !target.closest('[role=status]')) continue
        announced.push(...[...addedNodes].map((node) => node.textContent ?? ''))
      }
    }).observe(document, { childList: true, subtree: true })
  })
const announcements = (app: App) =>
  app.page.evaluate(() => (window as unknown as { announced: string[] }).announced.join(' '))

/** Checks that nothing offers editing and that dropped files are ignored. */
const expectReadOnly = async (app: App) => {
  const { page } = app
  for (const name of ['Edit data', 'Settings']) {
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0)
  }
  await page.mouse.click(300, 600, { button: 'right' })
  await expect(page.getByRole('menu')).toHaveCount(0)
  await page.getByRole('button', { name: 'File', exact: true }).click()
  await expect(page.getByRole('menuitem', { name: 'Export PNG…' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Open…' })).toHaveCount(0)
  await page.keyboard.press('Escape')

  const drawn = await nodeIds(app)
  // Prevented, or the browser would leave the Comparison for the file.
  const other = doc({ name: 'other', dependencies: [] })
  expect(await dropFiles(page, [{ name: 'other.json', text: other }])).toBe(true)
  expect(await nodeIds(app)).toEqual(drawn)
}

test('with no Changes, it says so and offers the full graph', async ({ app }, info) => {
  await recordAnnouncements(app)
  const reformatted = JSON.stringify(JSON.parse(VALID), null, 2)
  await app.open(comparisonArtifact(info, 'same.html', { before: VALID, after: reformatted }))

  await expect(message(app)).toContainText('No Changes')
  expect(await announcements(app)).toContain('No Changes')
  expect(await nodeIds(app)).toEqual([])
  // Neither has anything to act on.
  await expect(comparisonPanel(app).getByRole('switch')).toHaveCount(0)
  await expect(comparisonPanel(app).getByRole('list', { name: 'Legend' })).toHaveCount(0)
  await expectReadOnly(app)

  const { page } = app
  const noChanges = page.getByRole('region', { name: 'No Changes' })
  await noChanges.getByRole('button', { name: 'Show the full graph' }).click()
  await expect.poll(() => nodeIds(app)).toEqual(['mart.sales', 'raw.orders'])
  await expect(message(app)).toBeEmpty()
  // As the button clicked has gone.
  const back = comparisonPanel(app).getByRole('button', { name: 'Back to the Comparison' })
  await expect(back).toBeFocused()
  await expectReadOnly(app)

  await back.focus()
  await page.keyboard.press('Enter')
  await expect.poll(() => nodeIds(app)).toEqual([])
  await expect(message(app)).toContainText('No Changes')
  expect(app.networkRequests).toEqual([])
  expect(app.errors).toEqual([])
})

test('with every Change hidden by the filter, it says how many and turns the filter off', async ({
  app,
}, info) => {
  await recordAnnouncements(app)
  const after = doc(
    { name: 'raw.orders', dependencies: [], description: 'New', owner: 'Ann' },
    { name: 'mart.sales', dependencies: ['raw.orders'] },
  )
  await app.open(comparisonArtifact(info, 'hidden.html', { before: VALID, after }))

  await expect(message(app)).toContainText('No structural Changes')
  await expect(message(app)).toContainText('2 Changes are hidden by Structure only.')
  expect(await announcements(app)).toContain('2 Changes are hidden')
  expect(await nodeIds(app)).toEqual([])
  await expectReadOnly(app)

  const { page } = app
  const hidden = page.getByRole('region', { name: 'No structural Changes' })
  await hidden.getByRole('button', { name: 'Turn off Structure only' }).click()
  await expect.poll(async () => (await app.graph()).nodes.map((n) => n.mark)).toContain('altered')
  await expect(message(app)).toBeEmpty()
  const filter = comparisonPanel(app).getByRole('switch', { name: 'Structure only' })
  await expect(filter).not.toBeChecked()
  await expect(filter).toBeFocused()

  await page.keyboard.press('Space')
  await expect(message(app)).toContainText('No structural Changes')
  expect(app.errors).toEqual([])
})

test('a single hidden Change is not called several', async ({ app }, info) => {
  const after = VALID.replace('"mart.sales"', '"mart.sales","owner":"Ann"')
  await app.open(comparisonArtifact(info, 'one-hidden.html', { before: VALID, after }))
  await expect(message(app)).toContainText('1 Change is hidden by Structure only.')
})

const NOT_JSON = '{\n  "entities": [\n    { "name": "raw.orders" "dependencies": [] }\n  ]\n}'
const CYCLE = doc({ name: 'a', dependencies: ['b'] }, { name: 'b', dependencies: ['a'] })
const problems = (app: App) => app.page.getByRole('list', { name: 'Problems' })

for (const [name, before] of [
  ['not valid JSON', NOT_JSON],
  ['a dependency cycle', CYCLE],
] as const) {
  test(`with only "before" invalid (${name}), it shows the full "after" graph and says why`, async ({
    app,
  }, info) => {
    await recordAnnouncements(app)
    await app.open(comparisonArtifact(info, 'before-invalid.html', { before, after: VALID }))

    await expect(message(app)).toContainText("The versions couldn't be compared")
    await expect(message(app)).toContainText('The “before” version has Validation errors')
    expect(await announcements(app)).toContain("couldn't be compared")
    const { nodes, edges } = await app.graph()
    expect(nodes.map((n) => [n.id, n.mark, n.muted])).toEqual([
      ['raw.orders', null, false],
      ['mart.sales', null, false],
    ])
    expect(edges).toHaveLength(1)
    await expect(problems(app)).toHaveCount(0)
    await expectReadOnly(app)

    // The message doesn't cover the graph.
    const node = (await app.graph()).nodes.find((n) => n.id === 'mart.sales')!
    await app.page.mouse.click(node.renderedPosition.x, node.renderedPosition.y)
    const card = app.page.getByRole('complementary', { name: 'Entity details' })
    await expect(card).toContainText('mart.sales')
    await expect(card.getByRole('button', { name: 'Edit entity' })).toHaveCount(0)
    expect(app.errors).toEqual([])
  })
}

for (const [name, after, expected] of [
  ['not valid JSON', NOT_JSON, ['JSON syntax: Expected a comma', 'Line 3, col 28']],
  ['a dependency cycle', CYCLE, ['Dependencies form a cycle: a → b → a']],
] as const) {
  for (const [state, before] of [
    ['valid', VALID],
    ['also invalid', NOT_JSON],
  ] as const) {
    test(`with "after" invalid (${name}) and "before" ${state}, it lists the problems and draws nothing`, async ({
      app,
    }, info) => {
      await recordAnnouncements(app)
      await app.open(comparisonArtifact(info, 'after-invalid.html', { before, after }))

      await expect(message(app)).toContainText("The versions couldn't be compared")
      await expect(message(app)).toContainText(
        before === VALID
          ? 'The “after” version has Validation errors'
          : 'Both versions have Validation errors',
      )
      expect(await announcements(app)).toContain("couldn't be compared")
      for (const part of expected) await expect(problems(app)).toContainText(part)
      await expect(problems(app).getByRole('listitem')).toHaveCount(1)
      expect(await nodeIds(app)).toEqual([])
      await expectReadOnly(app)
      expect(app.networkRequests).toEqual([])
      expect(app.errors).toEqual([])
    })
  }
}

test('many problems can all be reached in a small window', async ({ app }, info) => {
  await app.page.setViewportSize({ width: 800, height: 400 })
  const entities = Array.from({ length: 150 }, (_, i) => ({ name: `e${i}` }))
  const after = JSON.stringify({ entities })
  await app.open(comparisonArtifact(info, 'many.html', { before: VALID, after }))

  await expect(problems(app).getByRole('listitem')).toHaveCount(101)
  await problems(app).focus()
  await app.page.keyboard.press('End')
  await expect(problems(app).getByText('…and 50 more')).toBeInViewport({ ratio: 1 })
})

test('versions without entities are explained too, with no full graph to offer', async ({
  app,
}, info) => {
  await app.open(comparisonArtifact(info, 'empty.html', { before: doc(), after: doc() }))
  await expect(message(app)).toContainText('No Changes')
  await expect(message(app)).toContainText('Neither version has any entities.')
  const noChanges = app.page.getByRole('region', { name: 'No Changes' })
  await expect(noChanges.getByRole('button')).toHaveCount(0)

  await app.open(comparisonArtifact(info, 'empty-after.html', { before: CYCLE, after: doc() }))
  await expect(message(app)).toContainText('The “after” version has no entities.')
})
