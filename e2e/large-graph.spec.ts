import type { Page } from '@playwright/test'
import { expect, test } from './support/fixtures'
import { largeEntities } from './support/largeDocument'

const LAYOUT_BUDGET_MS = 15_000

/** Records whether the "Laying out…" overlay was ever shown, even if only for a moment. */
async function watchForLayoutOverlay(page: Page) {
  await page.evaluate(() => {
    const seen = () => document.body.textContent.includes('Laying out…')
    window.__layoutOverlaySeen = seen()
    new MutationObserver(() => {
      if (seen()) window.__layoutOverlaySeen = true
    }).observe(document.body, { childList: true, subtree: true, characterData: true })
  })
  return () => page.evaluate(() => window.__layoutOverlaySeen === true)
}

declare global {
  interface Window {
    __layoutOverlaySeen?: boolean
  }
}

test('a 2,000-entity document lays out within the budget behind a "Laying out…" overlay', async ({
  app,
}) => {
  test.setTimeout(90_000)
  await app.open()
  const overlaySeen = await watchForLayoutOverlay(app.page)
  const entities = largeEntities(2000)

  const started = Date.now()
  await app.apply(JSON.stringify({ entities }))
  const elapsed = Date.now() - started

  test.info().annotations.push({ type: 'layout time', description: `${elapsed} ms` })
  expect(elapsed).toBeLessThan(LAYOUT_BUDGET_MS)
  expect(await overlaySeen()).toBe(true)
  await expect(app.page.getByText('Laying out…')).toBeHidden()
  const { nodes } = await app.graph()
  expect(nodes.length).toBeGreaterThanOrEqual(2000)
})

test('a small document lays out without the overlay', async ({ app }) => {
  await app.open()
  const overlaySeen = await watchForLayoutOverlay(app.page)

  await app.apply(JSON.stringify({ entities: largeEntities(100) }))

  expect(await overlaySeen()).toBe(false)
})
