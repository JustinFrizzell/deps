import type { NodeSnapshot } from '../../src/graph/testHandle'
import { documentText } from './doc'
import { dropFiles } from './dropFile'
import { fileMenu } from './fileMenu'
import { expect, type App } from './fixtures'

// What the Comparison specs share.

export const comparisonPanel = (app: App) => app.page.getByRole('region', { name: 'Comparison' })
export const entityCard = (app: App) =>
  app.page.getByRole('complementary', { name: 'Entity details' })

/** An entity's name, or a collapsed group's as "[members]". */
export const nameOf = ({ id, members }: NodeSnapshot) => (members ? `[${members.join()}]` : id)

/** Each drawn entity with its mark, or "muted", and each collapsed group with its label. */
export const drawnEntities = async (app: App) =>
  Object.fromEntries(
    (await app.graph()).nodes.map((n) => [
      nameOf(n),
      n.members ? n.label : (n.mark ?? (n.muted ? 'muted' : 'unmarked')),
    ]),
  )

/** The Selected entity's name, in a list that is empty when there is none. */
export const selected = async (app: App) =>
  (await app.graph()).nodes.filter((n) => n.outlineWidth > 0).map((n) => n.id)

export const clickEntity = async (app: App, name: string) => {
  const node = (await app.graph()).nodes.find((n) => nameOf(n) === name)!
  await app.page.mouse.click(node.renderedPosition.x, node.renderedPosition.y)
}

/** Hovers an entity until its card shows, following it if the graph is still moving. */
export const hoverEntity = (app: App, name: string) =>
  expect(async () => {
    const { x, y } = (await app.graph()).nodes.find((n) => n.id === name)!.renderedPosition
    await app.page.mouse.move(x, y, { steps: 3 })
    await expect(entityCard(app).locator('footer')).toHaveText(name, { timeout: 500 })
  }).toPass({ timeout: 10_000 })

/** Checks that nothing offers editing, for the drawn `entity` if any, and that drops are ignored. */
export async function expectReadOnly(app: App, entity?: string) {
  const { page } = app
  for (const name of ['Edit data', 'Settings']) {
    await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0)
  }

  if (entity !== undefined) {
    await clickEntity(app, entity)
    await expect(entityCard(app)).toContainText(entity)
    await expect(entityCard(app).getByRole('button', { name: 'Edit entity' })).toHaveCount(0)
    await expect(entityCard(app).getByRole('button', { name: 'Pin card' })).toBeVisible()
    const { renderedPosition } = (await app.graph()).nodes.find((n) => n.id === entity)!
    await page.mouse.click(renderedPosition.x, renderedPosition.y, { button: 'right' })
  }
  await page.mouse.click(300, 600, { button: 'right' })
  await expect(page.getByRole('menu')).toHaveCount(0)

  const { button } = fileMenu(page)
  await button.click()
  await expect(page.getByRole('menuitem', { name: 'Export PNG…' })).toBeVisible()
  await expect(page.getByRole('menuitem', { name: 'Open…' })).toHaveCount(0)
  await page.keyboard.press('Escape')
  // Closing the menu returns the focus, which could otherwise interrupt what the test does next.
  await expect(page.getByRole('menu')).toHaveCount(0)
  await expect(button).toBeFocused()

  const drawn = await drawnEntities(app)
  // Prevented, or the browser would leave the Comparison for the file.
  const other = { name: 'other.json', text: documentText({ other: [] }) }
  expect(await dropFiles(page, [other])).toBe(true)
  await expect(page.getByText('Drop a file to open it')).toHaveCount(0)
  expect(await drawnEntities(app)).toEqual(drawn)
}
