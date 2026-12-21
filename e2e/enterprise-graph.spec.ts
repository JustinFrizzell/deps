import { expect, test } from './support/fixtures'
import { enterpriseDocument } from './support/enterprise/enterpriseDocument'

// Generous, because shared CI machines are noisy. `pnpm bench` measures the real numbers.
const LAYOUT_BUDGET_MS = 15_000

test('a realistic 500-entity document lays out, traces and focuses', async ({ app }) => {
  test.setTimeout(60_000)
  await app.open()

  const started = Date.now()
  await app.apply(JSON.stringify(enterpriseDocument()))
  expect(Date.now() - started).toBeLessThan(LAYOUT_BUDGET_MS)
  expect((await app.graph()).nodes).toHaveLength(500)

  const search = app.page.getByRole('searchbox', { name: 'Search entities' })
  await search.fill('semantic.hr')
  await search.press('Enter')
  // A leftover query would override the trace.
  await app.page.getByRole('button', { name: 'Clear search' }).click()
  await search.blur()
  await app.page.keyboard.press('s')
  await app.page.keyboard.press('f')

  // All connected from the HR semantic model is exactly the HR Island.
  await expect.poll(async () => (await app.graph()).nodes.length).toBe(60)
  expect(app.errors).toEqual([])
})
