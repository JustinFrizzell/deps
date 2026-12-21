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

test('the graph is still drawn, identically, where web workers are blocked', async ({ app }) => {
  await app.open()
  const positions = async () => (await app.graph()).nodes.map((n) => [n.id, n.position])
  const withWorker = await positions()

  await app.page.addInitScript(() => {
    window.Worker = class {
      constructor() {
        throw new Error('Workers are blocked')
      }
    } as unknown as typeof Worker
  })
  await app.open()
  expect(await positions()).toEqual(withWorker)
})

test('a newer document replaces one that is still being laid out', async ({ app }) => {
  await app.open()
  await app.page.evaluate(
    ([large, small]) => Promise.all([window.__deps!.apply(large!), window.__deps!.apply(small!)]),
    [
      JSON.stringify(enterpriseDocument()),
      JSON.stringify({ entities: [{ name: 'only', dependencies: [] }] }),
    ],
  )
  expect((await app.graph()).nodes.map((n) => n.id)).toEqual(['only'])
  expect(app.errors).toEqual([])
})
