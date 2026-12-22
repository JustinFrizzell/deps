import type { GraphSnapshot } from '../src/graph/testHandle'
import { editor } from './support/editor'
import { expect, test } from './support/fixtures'

async function graphCentre(app: { graph: () => Promise<GraphSnapshot> }) {
  const { nodes } = await app.graph()
  const xs = nodes.map((n) => n.renderedPosition.x)
  const ys = nodes.map((n) => n.renderedPosition.y)
  return {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  }
}

const WITH_STAGING = JSON.stringify(
  {
    entities: [
      { name: 'raw.orders', dependencies: [] },
      { name: 'staging.orders', dependencies: ['raw.orders'] },
      { name: 'mart.orders', dependencies: ['staging.orders'] },
    ],
  },
  null,
  2,
)

test('editing a dependency and applying draws the new edge and fits the graph', async ({ app }) => {
  await app.open()
  const { page } = app
  // Pan the graph mostly off screen, so the fit after Apply is observable.
  const viewport = page.viewportSize()!
  // Drag from an empty corner, as a node may sit in the middle.
  await page.mouse.move(10, viewport.height - 10)
  await page.mouse.down()
  await page.mouse.move(viewport.width - 40, 40, { steps: 5 })
  await page.mouse.up()
  const panned = await graphCentre(app)
  expect(Math.abs(panned.x - viewport.width / 2)).toBeGreaterThan(200)

  const edit = editor(page)
  await edit.open()
  await edit.replaceText(WITH_STAGING)
  await edit.apply.click()

  await expect(edit.dialog).toBeHidden()
  await expect
    .poll(async () => {
      const { ready, edges } = await app.graph()
      return ready ? edges.map((e) => `${e.source}->${e.target}`).sort() : null
    })
    .toEqual(['raw.orders->staging.orders', 'staging.orders->mart.orders'])
  const centre = await graphCentre(app)
  expect(Math.abs(centre.x - viewport.width / 2)).toBeLessThan(5)
  expect(Math.abs(centre.y - viewport.height / 2)).toBeLessThan(5)
  const { nodes } = await app.graph()
  for (const node of nodes) {
    expect(node.renderedPosition.x).toBeGreaterThan(0)
    expect(node.renderedPosition.x).toBeLessThan(viewport.width)
    expect(node.renderedPosition.y).toBeGreaterThan(0)
    expect(node.renderedPosition.y).toBeLessThan(viewport.height)
  }
})

test('the editor shows the applied document with line numbers', async ({ app }) => {
  await app.open()
  const edit = editor(app.page)

  await edit.open()

  const parsed = JSON.parse(await edit.text())
  expect(parsed.entities).toContainEqual(
    expect.objectContaining({ name: 'start.start_here', dependencies: ['input.your_data.json'] }),
  )
  expect(parsed.settings.colourRules).toHaveLength(4)
  await expect(edit.dialog.locator('.cm-lineNumbers')).toContainText('1')
})

test('edits have no effect until Apply, and Cancel discards them', async ({ app }) => {
  await app.open()
  const edit = editor(app.page)
  const before = await app.graph()

  await edit.open()
  const applied = await edit.text()
  await edit.replaceText(WITH_STAGING)
  expect((await app.graph()).edges).toEqual(before.edges)
  await edit.cancel.click()

  await expect(edit.dialog).toBeHidden()
  expect((await app.graph()).edges).toEqual(before.edges)
  await edit.open()
  expect(await edit.text()).toBe(applied)
})

test('invalid JSON syntax is shown as an error and disables Apply until fixed', async ({ app }) => {
  await app.open()
  const edit = editor(app.page)
  await edit.open()

  await edit.replaceText('{ "entities": [ }')

  await expect(edit.problems).toContainText('JSON syntax')
  await expect(edit.apply).toBeDisabled()

  await edit.replaceText(WITH_STAGING)

  await expect(edit.problems).toBeHidden()
  await expect(edit.apply).toBeEnabled()
})

test('every dependency is drawn once, even with a repeat or names containing "->"', async ({
  app,
}) => {
  await app.open()
  await app.apply(
    JSON.stringify({
      entities: [
        { name: 'c', dependencies: [] },
        { name: 'c->a', dependencies: [] },
        { name: 'a->b', dependencies: ['c', 'c'] },
        { name: 'b', dependencies: ['c->a'] },
      ],
    }),
  )

  const { edges } = await app.graph()
  expect(edges.map((e) => [e.source, e.target]).sort()).toEqual([
    ['c', 'a->b'],
    ['c->a', 'b'],
  ])
})
