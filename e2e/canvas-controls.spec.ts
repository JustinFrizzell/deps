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

test('each control has a tooltip', async ({ app }) => {
  await app.open()

  for (const name of ['Zoom in', 'Zoom out', 'Reset to fit']) {
    await controls(app).getByRole('button', { name }).hover()
    await expect(app.page.getByRole('tooltip')).toHaveText(name)
    // Several moves, so Radix sees the pointer leave the tooltip's grace area.
    await app.page.mouse.move(0, 0, { steps: 5 })
    await expect(app.page.getByRole('tooltip')).toBeHidden()
  }
})

test('an entity can be dragged, and Reset to fit restores the layout and fits', async ({ app }) => {
  await app.open()
  const before = await node(app, 'raw.orders')
  const fitted = await app.graph()

  const { x, y } = before.renderedPosition
  await app.page.mouse.move(x, y)
  await app.page.mouse.down()
  await app.page.mouse.move(x + 60, y + 120, { steps: 8 })
  await app.page.mouse.up()

  const dragged = await node(app, 'raw.orders')
  expect(dragged.position.y).toBeGreaterThan(before.position.y + 20)

  await controls(app).getByRole('button', { name: 'Zoom in' }).click()
  await expect.poll(() => zoom(app)).toBeGreaterThan(fitted.zoom)

  await controls(app).getByRole('button', { name: 'Reset to fit' }).click()
  await expect.poll(async () => (await node(app, 'raw.orders')).position).toEqual(before.position)
  await expect.poll(() => zoom(app)).toBeCloseTo(fitted.zoom, 5)
  await expect.poll(async () => (await app.graph()).pan.x).toBeCloseTo(fitted.pan.x, 1)
})
