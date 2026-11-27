import fs from 'node:fs'
import { DIST_DIR } from './support/artifact'
import { expect, test } from './support/fixtures'

test('the default document renders raw.orders feeding mart.orders, left to right', async ({
  app,
}) => {
  await app.open()

  const { nodes, edges } = await app.graph()
  expect(nodes.map((n) => n.id).sort()).toEqual(['mart.orders', 'raw.orders'])
  expect(edges).toEqual([expect.objectContaining({ source: 'raw.orders', target: 'mart.orders' })])

  const raw = nodes.find((n) => n.id === 'raw.orders')!
  const mart = nodes.find((n) => n.id === 'mart.orders')!
  expect(raw.label).toBe('orders\nraw')
  expect(raw.renderedPosition.x).toBeLessThan(mart.renderedPosition.x)

  const viewport = app.page.viewportSize()!
  for (const node of nodes) {
    expect(node.renderedPosition.x).toBeGreaterThan(0)
    expect(node.renderedPosition.x).toBeLessThan(viewport.width)
    expect(node.renderedPosition.y).toBeGreaterThan(0)
    expect(node.renderedPosition.y).toBeLessThan(viewport.height)
  }
})

test('shows the logo in the top bar', async ({ app }) => {
  await app.open()

  await expect(app.page.getByRole('banner').getByText('dep2')).toBeVisible()
})

test('makes no network requests', async ({ app }) => {
  await app.open()

  expect(app.networkRequests).toEqual([])
})

test('opens without errors', async ({ app }) => {
  await app.open()

  expect(app.errors).toEqual([])
})

test('the build is a single self-contained file', () => {
  expect(fs.readdirSync(DIST_DIR)).toEqual(['dep2.html'])
})
