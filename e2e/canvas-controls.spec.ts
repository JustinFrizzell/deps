import type { App } from './support/fixtures'
import { expect, test } from './support/fixtures'

const controls = (app: App) => app.page.getByRole('toolbar', { name: 'Canvas controls' })

async function zoom(app: App) {
  return (await app.graph()).zoom
}

async function node(app: App, id: string) {
  return (await app.graph()).nodes.find((n) => n.id === id)!
}

test('zoom in and zoom out change the zoom level', async ({ app }) => {
  await app.open()
  const initial = await zoom(app)

  await controls(app).getByRole('button', { name: 'Zoom in' }).click()
  await expect.poll(() => zoom(app)).toBeGreaterThan(initial)

  const zoomedIn = await zoom(app)
  await controls(app).getByRole('button', { name: 'Zoom out' }).click()
  await expect.poll(() => zoom(app)).toBeLessThan(zoomedIn)
})

test('each control has a tooltip with its keyboard shortcut', async ({ app }) => {
  await app.open()

  for (const [name, shortcut] of [
    ['Zoom in', '+'],
    ['Zoom out', '-'],
    ['Reset to fit', '0'],
  ] as const) {
    await controls(app).getByRole('button', { name }).hover()
    await expect(app.page.getByRole('tooltip')).toHaveText(`${name}${shortcut}`)
    // Several moves, so Radix sees the pointer leave the tooltip's grace area.
    await app.page.mouse.move(0, 0, { steps: 5 })
    await expect(app.page.getByRole('tooltip')).toBeHidden()
  }
})

test('keyboard shortcuts control zoom, fit, focus, and trace modes', async ({ app }) => {
  await app.open()
  const initial = await zoom(app)

  await app.page.keyboard.press('+')
  await expect.poll(() => zoom(app)).toBeGreaterThan(initial)
  const zoomedIn = await zoom(app)

  await app.page.keyboard.press('-')
  await expect.poll(() => zoom(app)).toBeLessThan(zoomedIn)

  await app.page.keyboard.press('0')
  await expect.poll(() => zoom(app)).toBeCloseTo(initial, 2)

  // Select a node and test WASD trace mode shortcuts + toggle off + F for Focus/Exit Focus.
  const target = await node(app, 'explore.trace_modes')
  await app.page.mouse.click(target.renderedPosition.x, target.renderedPosition.y)

  await app.page.keyboard.press('a')
  await expect(controls(app).getByRole('radio', { name: 'Upstream' })).toBeChecked()

  await app.page.keyboard.press('d')
  await expect(controls(app).getByRole('radio', { name: 'Downstream' })).toBeChecked()

  await app.page.keyboard.press('w')
  await expect(controls(app).getByRole('radio', { name: 'Both directions' })).toBeChecked()

  await app.page.keyboard.press('s')
  await expect(controls(app).getByRole('radio', { name: 'All connected' })).toBeChecked()

  // Pressing the active trace shortcut turns it off.
  await app.page.keyboard.press('s')
  await expect(controls(app).getByRole('radio', { name: 'All connected' })).not.toBeChecked()

  // F focuses the highlighted trace, and F again exits Focus.
  await app.page.keyboard.press('a')
  const fullCount = (await app.graph()).nodes.length
  await app.page.keyboard.press('f')
  await expect.poll(async () => (await app.graph()).nodes.length).toBeLessThan(fullCount)
  await app.page.keyboard.press('f')
  await expect.poll(async () => (await app.graph()).nodes.length).toBe(fullCount)

  // Shortcuts are ignored while typing in the search box.
  const search = app.page.getByRole('searchbox', { name: 'Search entities' })
  await search.click()
  await app.page.keyboard.type('d')
  await expect(search).toHaveValue('d')
  await expect(controls(app).getByRole('radio', { name: 'Upstream' })).toBeChecked()
})

test('an entity can be dragged, and Reset to fit fits the viewport without moving it back', async ({
  app,
}) => {
  await app.open()
  const before = await node(app, 'start.start_here')

  const { x, y } = before.renderedPosition
  await app.page.mouse.move(x, y)
  await app.page.mouse.down()
  await app.page.mouse.move(x + 60, y + 120, { steps: 8 })
  await app.page.mouse.up()

  const dragged = await node(app, 'start.start_here')
  expect(dragged.position.y).toBeGreaterThan(before.position.y + 20)

  const beforeZoom = await zoom(app)
  await controls(app).getByRole('button', { name: 'Zoom in' }).click()
  await expect.poll(() => zoom(app)).toBeGreaterThan(beforeZoom)

  await controls(app).getByRole('button', { name: 'Reset to fit' }).click()
  await expect.poll(() => zoom(app)).toBeCloseTo(beforeZoom, 2)
  await expect
    .poll(async () => (await node(app, 'start.start_here')).position)
    .toEqual(dragged.position)
})
