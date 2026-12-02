import fs from 'node:fs'
import { DIST_DIR } from './support/artifact'
import { expect, test } from './support/fixtures'

test('the default document renders the interactive demo tour, left to right, within the viewport', async ({
  app,
}) => {
  await app.open()

  const { nodes, edges } = await app.graph()
  expect(nodes.map((n) => n.id).sort()).toEqual([
    'customise.colour_rules',
    'customise.edit_data',
    'explore.detail_card',
    'explore.focus',
    'explore.search',
    'explore.trace_modes',
    'input.your_data.json',
    'share.export_png',
    'share.offline_viewer',
    'start.welcome',
  ])
  expect(edges).toContainEqual(
    expect.objectContaining({ source: 'input.your_data.json', target: 'start.welcome' }),
  )

  const input = nodes.find((n) => n.id === 'input.your_data.json')!
  const welcome = nodes.find((n) => n.id === 'start.welcome')!
  expect(input.label).toBe('your_data.json')
  expect(input.classes).toContain('undocumented')
  expect(input.colour).toBeNull()
  expect(welcome.label).toBe('welcome')
  expect(welcome.colour).toBe('blue')
  expect(input.renderedPosition.x).toBeLessThan(welcome.renderedPosition.x)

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

  await expect(app.page.getByRole('banner').getByText('deps')).toBeVisible()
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
  expect(fs.readdirSync(DIST_DIR)).toEqual(['deps.html'])
})
