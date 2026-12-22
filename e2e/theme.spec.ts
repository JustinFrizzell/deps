import type { Page } from '@playwright/test'
import { expect, test, type App } from './support/fixtures'

const themeToggle = (page: Page) =>
  page.getByRole('button', { name: /switch to (light|dark) theme/i })

async function cardFill(app: App) {
  const { nodes } = await app.graph()
  return nodes.find((n) => n.id === 'input.your_data.json')!.colours.background
}

const brightness = (rgb: string) =>
  rgb
    .match(/\d+/g)!
    .slice(0, 3)
    .reduce((sum, channel) => sum + Number(channel), 0) / 3

test.describe('with a light OS preference', () => {
  test.use({ colorScheme: 'light' })

  test('opens in light mode with light graph colours', async ({ app }) => {
    await app.open()

    await expect(app.page.locator('html')).not.toHaveClass(/\bdark\b/)
    await expect(themeToggle(app.page)).toHaveAccessibleName('Switch to dark theme')
    expect(brightness(await cardFill(app))).toBeGreaterThan(200)
  })

  test('the theme toggle has a tooltip matching the other top-bar buttons', async ({ app }) => {
    await app.open()

    await themeToggle(app.page).hover()
    await expect(app.page.getByRole('tooltip')).toHaveText('Switch to dark theme')
  })

  test('the toggle switches to dark and restyles the graph without re-laying out', async ({
    app,
  }) => {
    await app.open()
    const before = await app.graph()
    const raw = before.nodes.find((n) => n.id === 'start.start_here')!
    await app.page.mouse.move(raw.renderedPosition.x, raw.renderedPosition.y)
    await app.page.mouse.down()
    await app.page.mouse.move(raw.renderedPosition.x, raw.renderedPosition.y + 60, { steps: 5 })
    await app.page.mouse.up()
    const dragged = (await app.graph()).nodes.find((n) => n.id === 'start.start_here')!.position
    expect(dragged.y).not.toBeCloseTo(raw.position.y)

    await themeToggle(app.page).click()

    await expect(app.page.locator('html')).toHaveClass(/\bdark\b/)
    await expect(themeToggle(app.page)).toHaveAccessibleName('Switch to light theme')
    await expect.poll(async () => brightness(await cardFill(app))).toBeLessThan(60)
    const after = await app.graph()
    expect(after.nodes.find((n) => n.id === 'start.start_here')!.position).toEqual(dragged)
    expect(after.zoom).toBe(before.zoom)
    expect(after.pan).toEqual(before.pan)
    expect(app.errors).toEqual([])
  })

  test('the chosen theme is remembered across a reload', async ({ app }) => {
    await app.open()
    await themeToggle(app.page).click()
    await expect(app.page.locator('html')).toHaveClass(/\bdark\b/)

    await app.open()

    await expect(app.page.locator('html')).toHaveClass(/\bdark\b/)
    expect(brightness(await cardFill(app))).toBeLessThan(60)
  })
})

test.describe('with a dark OS preference', () => {
  test.use({ colorScheme: 'dark' })

  test('opens in dark mode with dark graph colours', async ({ app }) => {
    await app.open()

    await expect(app.page.locator('html')).toHaveClass(/\bdark\b/)
    await expect(themeToggle(app.page)).toHaveAccessibleName('Switch to light theme')
    expect(brightness(await cardFill(app))).toBeLessThan(60)
  })

  test('the toggle overrides the OS preference, and the override survives a reload', async ({
    app,
  }) => {
    await app.open()
    await themeToggle(app.page).click()
    await expect(app.page.locator('html')).not.toHaveClass(/\bdark\b/)

    await app.open()

    await expect(app.page.locator('html')).not.toHaveClass(/\bdark\b/)
    expect(brightness(await cardFill(app))).toBeGreaterThan(200)
  })
})
