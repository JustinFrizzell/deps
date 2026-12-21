import { expect, test, type App } from './support/fixtures'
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

/** Holds layouts back from now on, so a test can act while one is running. Returns the release. */
async function holdLayouts({ page }: App) {
  const release = await page.evaluateHandle(() => {
    const held: (() => void)[] = []
    const { postMessage } = Worker.prototype
    Worker.prototype.postMessage = function (this: Worker, message: unknown) {
      held.push(() => postMessage.call(this, message))
    }
    return () => {
      Worker.prototype.postMessage = postMessage
      for (const send of held) send()
    }
  })
  return () => release.evaluate((send) => send())
}

/** Applies a document without waiting for the layout; returns a wait for the drawn graph. */
async function startApplying({ page }: App, document: unknown) {
  const applied = await page.evaluateHandle(
    (text) => ({ done: window.__deps!.apply(text) }),
    JSON.stringify(document),
  )
  return () => applied.evaluate(({ done }) => done)
}

const SINGLE = { entities: [{ name: 'only', dependencies: [] }] }
const CHAIN = {
  entities: Array.from({ length: 40 }, (_, i) => ({
    name: `chain.step_${i}`,
    dependencies: i === 0 ? [] : [`chain.step_${i - 1}`],
  })),
}

test('a theme changed during a layout applies to the new graph', async ({ app }) => {
  const colours = async () => (await app.graph()).nodes.map(({ id, colours }) => ({ id, colours }))
  await app.page.emulateMedia({ colorScheme: 'dark' })
  await app.open()
  await app.apply(JSON.stringify(CHAIN))
  const dark = await colours()

  await app.page.emulateMedia({ colorScheme: 'light' })
  await app.apply(JSON.stringify(SINGLE))
  const release = await holdLayouts(app)
  const drawn = await startApplying(app, CHAIN)
  await app.page.emulateMedia({ colorScheme: 'dark' })
  await expect(app.page.locator('html')).toHaveClass(/\bdark\b/)
  await release()
  await drawn()

  expect(await colours()).toEqual(dark)
})

test('a new graph is fitted even while the view is still animating', async ({ app }) => {
  const view = async () => {
    const { zoom, pan } = await app.graph()
    return { zoom, pan }
  }
  await app.open()
  await app.apply(JSON.stringify(CHAIN))
  const fitted = await view()

  await app.apply(JSON.stringify(SINGLE))
  const release = await holdLayouts(app)
  const drawn = await startApplying(app, CHAIN)
  await app.page.keyboard.press('0')
  await release()
  await drawn()
  // Longer than the animation, which would otherwise end on the old graph's fit.
  await app.page.waitForTimeout(500)

  expect(await view()).toEqual(fitted)
})
