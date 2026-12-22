import type { App } from './support/fixtures'
import { expect, test } from './support/fixtures'

const DOCUMENT = {
  entities: [
    { name: 'raw.orders', dependencies: [] },
    { name: 'raw.customers', dependencies: [] },
    { name: 'stg.orders', dependencies: ['raw.orders'] },
    { name: 'stg.customers', dependencies: ['raw.customers'] },
    { name: 'mart.order_summary', dependencies: ['stg.orders', 'stg.customers'] },
  ],
}

const searchBox = (app: App) => app.page.getByRole('searchbox', { name: 'Search entities' })
const results = (app: App) => app.page.getByRole('list', { name: 'Search results' })

async function open(app: App, document: unknown = DOCUMENT) {
  await app.open()
  await app.apply(JSON.stringify(document))
}

async function unfadedNodes(app: App) {
  const { nodes } = await app.graph()
  return nodes
    .filter((n) => !n.classes.includes('faded'))
    .map((n) => n.id)
    .sort()
}

async function selected(app: App) {
  return (await app.graph()).nodes.filter((n) => n.classes.includes('selected')).map((n) => n.id)
}

async function clickEntity(app: App, id: string) {
  const node = (await app.graph()).nodes.find((n) => n.id === id)!
  await app.page.mouse.click(node.renderedPosition.x, node.renderedPosition.y)
}

test('matches are highlighted and the rest faded until the search is cleared', async ({ app }) => {
  await open(app)
  const border = async (id: string) =>
    (await app.graph()).nodes.find((n) => n.id === id)!.colours.border
  const plainBorder = await border('raw.orders')

  await searchBox(app).fill('ORDER')

  await expect
    .poll(() => unfadedNodes(app))
    .toEqual(['mart.order_summary', 'raw.orders', 'stg.orders'])
  const { edges, nodes } = await app.graph()
  expect(edges.every((e) => e.classes.includes('faded'))).toBe(true)
  // Matches get a ring-coloured border, distinct from the selection's outline.
  const match = nodes.find((n) => n.id === 'raw.orders')!
  expect(match.colours.border).not.toEqual(plainBorder)
  expect(match.outlineWidth).toBe(0)

  await searchBox(app).fill('')
  await expect.poll(() => unfadedNodes(app)).toHaveLength(DOCUMENT.entities.length)
  expect(await border('raw.orders')).toEqual(plainBorder)
})

test('the typed letter is painted before the graph is highlighted', async ({ app }) => {
  await open(app)
  await searchBox(app).focus()
  const nextFrame = app.page.evaluate(
    () =>
      new Promise((resolve) =>
        window.addEventListener(
          'input',
          (event) =>
            requestAnimationFrame(() =>
              resolve({
                value: (event.target as HTMLInputElement).value,
                faded: window.__deps!.snapshot().nodes.some((n) => n.classes.includes('faded')),
              }),
            ),
          { once: true },
        ),
      ),
  )

  await app.page.keyboard.press('c')

  expect(await nextFrame).toEqual({ value: 'c', faded: false })
  await expect.poll(() => unfadedNodes(app)).toEqual(['raw.customers', 'stg.customers'])
})

test('search highlighting overrides trace fading while a query is present', async ({ app }) => {
  await open(app)
  await clickEntity(app, 'raw.orders')
  await app.page
    .getByRole('toolbar', { name: 'Canvas controls' })
    .getByRole('radio', { name: 'Downstream' })
    .click()
  await expect
    .poll(() => unfadedNodes(app))
    .toEqual(['mart.order_summary', 'raw.orders', 'stg.orders'])

  await searchBox(app).fill('customers')
  await expect.poll(() => unfadedNodes(app)).toEqual(['raw.customers', 'stg.customers'])
  const { edges } = await app.graph()
  expect(edges.some((e) => e.classes.includes('traced'))).toBe(false)

  await searchBox(app).fill('')
  await expect
    .poll(() => unfadedNodes(app))
    .toEqual(['mart.order_summary', 'raw.orders', 'stg.orders'])
})

test('the dropdown lists each match with its Display name and Namespace', async ({ app }) => {
  await open(app)

  await searchBox(app).fill('customers')

  await expect(app.page.getByText('2 matches')).toBeVisible()
  await expect(results(app).getByRole('listitem')).toHaveText([
    /^customers\s*raw$/,
    /^customers\s*stg$/,
  ])
  await expect(results(app).getByRole('button', { name: 'stg.customers' })).toBeVisible()

  await searchBox(app).fill('nothing like this')
  await expect(app.page.getByText('0 matches')).toBeVisible()
  await expect(results(app)).toBeHidden()
})

test('clicking a result selects and centres it', async ({ app }) => {
  await open(app)
  // Pan by dragging empty canvas, so the target is well away from the centre.
  const { height } = app.page.viewportSize()!
  await app.page.mouse.move(10, height - 10)
  await app.page.mouse.down()
  await app.page.mouse.move(200, height - 150, { steps: 5 })
  await app.page.mouse.up()

  await searchBox(app).fill('summary')
  await results(app).getByRole('button', { name: 'mart.order_summary' }).click()

  await expect.poll(() => selected(app)).toEqual(['mart.order_summary'])
  await expect(results(app)).toBeHidden()
  await expectCentred(app, 'mart.order_summary')
})

test('a long result list is not capped and scrolls to the last match', async ({ app }) => {
  const count = 600
  const entities = Array.from({ length: count }, (_, i) => ({
    name: `ns.table_${String(i).padStart(4, '0')}`,
    dependencies: [],
  }))
  await open(app, { entities })

  await searchBox(app).fill('table_')

  await expect(app.page.getByText(`${count} matches`)).toBeVisible()
  const last = `ns.table_${String(count - 1).padStart(4, '0')}`
  await results(app).evaluate((list) => (list.scrollTop = list.scrollHeight))
  await results(app).getByRole('button', { name: last }).click()
  await expect.poll(() => selected(app)).toEqual([last])
  await expectCentred(app, last)
})

test('Enter picks the first match', async ({ app }) => {
  await open(app)

  await searchBox(app).fill('stg.')
  await searchBox(app).press('Enter')

  await expect.poll(() => selected(app)).toEqual(['stg.orders'])
  await expectCentred(app, 'stg.orders')
  await expect(results(app)).toBeHidden()
})

test('a blank focused search box lists all entities without highlighting the graph', async ({
  app,
}) => {
  await open(app)

  await searchBox(app).focus()

  await expect(app.page.getByText(`${DOCUMENT.entities.length} entities`)).toBeVisible()
  await expect(results(app).getByRole('listitem')).toHaveText([
    /^customers\s*raw$/,
    /^customers\s*stg$/,
    /^order_summary\s*mart$/,
    /^orders\s*raw$/,
    /^orders\s*stg$/,
  ])
  await expect.poll(() => unfadedNodes(app)).toHaveLength(DOCUMENT.entities.length)

  // Enter does nothing while blank; Escape closes the dropdown.
  await searchBox(app).press('Enter')
  expect(await selected(app)).toEqual([])
  await expect(results(app)).toBeVisible()

  await searchBox(app).press('Escape')
  await expect(results(app)).toBeHidden()
})

test('picking a result clears the search and shows the trace of the picked entity', async ({
  app,
}) => {
  await open(app)
  await clickEntity(app, 'raw.orders')
  await app.page
    .getByRole('toolbar', { name: 'Canvas controls' })
    .getByRole('radio', { name: 'Upstream' })
    .click()

  await searchBox(app).fill('customers')
  await results(app).getByRole('button', { name: 'stg.customers' }).click()

  await expect.poll(() => selected(app)).toEqual(['stg.customers'])
  await expect(searchBox(app)).toHaveValue('')
  await expect.poll(() => unfadedNodes(app)).toEqual(['raw.customers', 'stg.customers'])
  const { edges } = await app.graph()
  expect(edges.filter((e) => e.classes.includes('traced'))).toHaveLength(1)
})

test('clicking an entity on the graph clears the search; clicking empty canvas keeps it', async ({
  app,
}) => {
  await open(app)
  await searchBox(app).fill('customers')
  await expect.poll(() => unfadedNodes(app)).toEqual(['raw.customers', 'stg.customers'])

  const { height } = app.page.viewportSize()!
  await app.page.mouse.click(10, height - 10)
  await expect(results(app)).toBeHidden()
  await expect(searchBox(app)).toHaveValue('customers')

  await clickEntity(app, 'stg.customers')
  await expect.poll(() => selected(app)).toEqual(['stg.customers'])
  await expect(searchBox(app)).toHaveValue('')
  await expect.poll(() => unfadedNodes(app)).toHaveLength(DOCUMENT.entities.length)
})

test('Esc clears the search but keeps the selection', async ({ app }) => {
  await open(app)
  await searchBox(app).fill('stg.')
  await searchBox(app).press('Enter')
  await expect.poll(() => selected(app)).toEqual(['stg.orders'])

  await searchBox(app).fill('raw.')
  await expect.poll(() => unfadedNodes(app)).toEqual(['raw.customers', 'raw.orders'])
  await searchBox(app).press('Escape')

  await expect(searchBox(app)).toHaveValue('')
  await expect.poll(() => unfadedNodes(app)).toHaveLength(DOCUMENT.entities.length)
  expect(await selected(app)).toEqual(['stg.orders'])
})

async function expectCentred(app: App, id: string) {
  const viewport = app.page.viewportSize()!
  await expect
    .poll(async () => {
      const node = (await app.graph()).nodes.find((n) => n.id === id)!
      return (
        Math.abs(node.renderedPosition.x - viewport.width / 2) < 2 &&
        Math.abs(node.renderedPosition.y - viewport.height / 2) < 2
      )
    })
    .toBe(true)
}
