import fs from 'node:fs'
import {
  ENTERPRISE_UNIT_SIZE,
  enterpriseDocument,
} from '../e2e/support/enterprise/enterpriseDocument'
import { editor } from '../e2e/support/editor'
import { expect, test, type App } from '../e2e/support/fixtures'
import { injectedArtifact } from '../e2e/support/inject'
import type { Point } from '../src/graph/testHandle'
import { installProbe, median, summarise, type Timing } from './probe'

/** Stands in for an ordinary work laptop. */
const CPU_SLOWDOWN = Number(process.env.BENCH_CPU ?? 4)
const REPEATS = Number(process.env.BENCH_REPEATS ?? 5)
const SIZES = (process.env.BENCH_SIZES ?? '500,1000,2000').split(',').map(Number)

const RESPONSE_TARGET = 100
const BLOCKED_TARGET = 200
const LAYOUT_TARGET = 2000
const FPS_TARGET = 30

interface Row {
  size: number
  scenario: string
  metric: string
  value: number
  pass: boolean
}
const rows: Row[] = []

test.afterAll(() => {
  const line = (r: Row) =>
    `${String(r.size).padStart(5)}  ${r.scenario.padEnd(24)} ${r.metric.padEnd(10)} ${r.value.toFixed(0).padStart(7)}  ${r.pass ? 'ok' : 'MISS'}`
  console.log(
    `\n${CPU_SLOWDOWN}x CPU slowdown, median of ${REPEATS}, totals corrected for the unslowed worker\n${rows.map(line).join('\n')}\n`,
  )
  fs.mkdirSync('test-results', { recursive: true })
  fs.writeFileSync('test-results/bench.json', JSON.stringify(rows, null, 2))
})

for (const size of SIZES) {
  test(`${size} entities`, async ({ app }, testInfo) => {
    const { page } = app
    await installProbe(page)
    const add = (scenario: string, metric: string, value: number, pass: boolean) =>
      rows.push({ size, scenario, metric, value, pass })

    /** Repeats an input, timing the next `event`. Each run starts from the state `reset` restores. */
    const respond = async (
      scenario: string,
      event: string,
      act: () => Promise<unknown>,
      reset: () => Promise<unknown> = async () => {},
    ) => {
      const runs: Timing[] = []
      for (let i = 0; i < REPEATS; i++) {
        await page.evaluate((type) => window.__probe.arm(type), event)
        await act()
        runs.push(await page.evaluate(() => window.__probe.result()))
        await reset()
      }
      const response = median(runs.map((r) => r.response))
      const blocked = median(runs.map((r) => r.blocked))
      add(scenario, 'response', response, response <= RESPONSE_TARGET)
      add(scenario, 'blocked', blocked, blocked <= BLOCKED_TARGET)
      return runs
    }

    /**
     * The time a redraw would take if the slowdown reached workers too. A little pessimistic:
     * it assumes the page only waits while the worker runs, and includes starting the worker.
     */
    const corrected = async (elapsed: number, since: number) =>
      elapsed +
      (CPU_SLOWDOWN - 1) * (await page.evaluate((t) => window.__probe.workerTime(t), since))

    /** Repeats an action that redraws the graph, timing it until the graph is ready. */
    const redraw = async (
      scenario: string,
      act: () => Promise<unknown>,
      reset: () => Promise<unknown> = async () => {},
    ) => {
      const total: number[] = []
      const blocked: number[] = []
      for (let i = 0; i < REPEATS; i++) {
        const start = await page.evaluate(() => performance.now())
        await act()
        const end = await ready(app)
        total.push(await corrected(end - start, start))
        blocked.push(await page.evaluate((since) => window.__probe.longestTask(since), start))
        await reset()
      }
      add(scenario, 'total', median(total), median(total) <= LAYOUT_TARGET)
      add(scenario, 'blocked', median(blocked), median(blocked) <= BLOCKED_TARGET)
    }

    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU_SLOWDOWN })
    const url = injectedArtifact(
      testInfo,
      'enterprise.html',
      JSON.stringify(enterpriseDocument(size / ENTERPRISE_UNIT_SIZE), null, 2),
    )

    const opens: number[] = []
    const openBlocked: number[] = []
    for (let i = 0; i < REPEATS; i++) {
      await page.goto(url)
      opens.push(await corrected(await ready(app), 0))
      openBlocked.push(await page.evaluate(() => window.__probe.longestTask(0)))
    }
    add('open', 'total', median(opens), median(opens) <= LAYOUT_TARGET)
    add('open', 'blocked', median(openBlocked), median(openBlocked) <= BLOCKED_TARGET)
    expect((await app.graph()).nodes).toHaveLength(size)

    const frames = async (scenario: string, run: () => Promise<number[]>) => {
      const samples = []
      for (let i = 0; i < REPEATS; i++) samples.push(summarise(await run()))
      const fps = median(samples.map((sample) => sample.fps))
      add(scenario, 'fps', fps, fps >= FPS_TARGET)
      const p95 = median(samples.map((sample) => sample.p95))
      add(scenario, 'p95 frame', p95, p95 <= 1000 / FPS_TARGET)
    }
    const pan = () => page.evaluate(() => window.__probe.drag(120))
    const view = async () => {
      const { zoom, pan } = await app.graph()
      return { zoom, pan }
    }

    const fitted = await view()
    await frames('pan, fitted', pan)
    expect((await view()).pan).not.toEqual(fitted.pan)
    await frames('zoom', () => page.evaluate(() => window.__probe.wheel(120)))
    for (let i = 0; (await view()).zoom < 0.7 && i < 30; i++) {
      await page.keyboard.press('+')
      await page.waitForTimeout(200)
    }
    expect((await view()).zoom).toBeGreaterThanOrEqual(0.7)
    await frames('pan, close up', pan)
    await page.keyboard.press('0')
    await page.waitForTimeout(500)

    const search = page.getByRole('searchbox', { name: 'Search entities' })
    const hub = 'gold.shared.dim_customer'
    const pick = async (name: string) => {
      await search.fill(name)
      await search.press('Enter')
      // A leftover query would override the trace.
      await page.getByRole('button', { name: 'Clear search' }).click()
      await search.blur()
      await page.waitForTimeout(500)
    }
    const nodeAt = async (name: string) =>
      (await app.graph()).nodes.find((n) => n.id === name)!.renderedPosition

    await pick(hub)
    const at = await nodeAt(hub)
    const clear = async () => {
      await page.keyboard.press('Escape')
      await page.mouse.move(at.x, at.y + 200)
      await page.waitForTimeout(100)
    }
    await clear()
    // Hovering the entity already on the detail card does no work, so alternate between two.
    const { nodes } = await app.graph()
    const other = nodes
      .filter((n) => n.id !== hub)
      .map((n) => n.renderedPosition)
      .sort((a, b) => distance(a, at) - distance(b, at))[0]!
    await respond(
      'hover',
      'mousemove',
      () => page.mouse.move(at.x, at.y),
      () => page.mouse.move(other.x, other.y),
    )
    await clear()
    await respond('select', 'mouseup', () => page.mouse.click(at.x, at.y), clear)

    await pick(hub)
    await page.keyboard.press('w')
    await expect
      .poll(
        async () => (await app.graph()).edges.filter((e) => e.classes.includes('traced')).length,
      )
      .toBeGreaterThan(100)
    await page.keyboard.press('w')
    await respond(
      'trace both directions',
      'keydown',
      () => page.keyboard.press('w'),
      () => page.keyboard.press('w'),
    )
    await page.keyboard.press('Escape')
    await search.click()
    const keystrokes = await respond(
      'search keystroke',
      'keydown',
      () => page.keyboard.press('d'),
      async () => {
        await page.keyboard.press('Backspace')
        // The highlight follows the letter, so let it clear before the next run.
        await page.waitForTimeout(1000)
      },
    )
    // The response is the letter; this is the highlight on the graph.
    const highlighted = median(
      keystrokes.map(({ redrawn }) => {
        if (redrawn === null) throw new Error('The search did not redraw the graph')
        return redrawn
      }),
    )
    add('search keystroke', 'highlight', highlighted, highlighted <= RESPONSE_TARGET)
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')

    await pick(hub)
    await page.keyboard.press('w')
    await redraw(
      'enter focus',
      () => page.keyboard.press('f'),
      async () => {
        await page.keyboard.press('f')
        await ready(app)
      },
    )
    await page.keyboard.press('f')
    await ready(app)
    const focused = (await app.graph()).nodes.length
    expect(focused).toBeGreaterThan(100)
    expect(focused).toBeLessThan(size)
    await redraw(
      'exit focus',
      () => page.keyboard.press('f'),
      async () => {
        await page.keyboard.press('f')
        await ready(app)
      },
    )
    await page.keyboard.press('f')
    await ready(app)

    // Editing a description changes nothing that is drawn.
    await pick(hub)
    const centre = await nodeAt(hub)
    // Esc closed the card earlier. Zoomed out, the entity is only a few pixels tall.
    await page.mouse.move(centre.x, centre.y)
    const card = page.getByRole('complementary', { name: 'Entity details' })
    const startEdit = async (i: number) => {
      await card.getByRole('button', { name: 'Edit entity' }).click()
      await card.getByLabel('Description').fill(`Edited ${i}`)
    }
    let edits = 0
    await startEdit(edits)
    await redraw(
      'save a description',
      () => card.getByRole('button', { name: 'Save' }).click(),
      () => startEdit(++edits),
    )
    await card.getByRole('button', { name: 'Cancel' }).click()

    const json = editor(page)
    await json.open()
    await page.keyboard.press('ControlOrMeta+End')
    await page.waitForTimeout(500)
    await respond('editor keystroke', 'keydown', () => page.keyboard.press('Space'))
    expect(app.errors).toEqual([])
  })
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

/** Waits until the wanted graph is drawn and painted; returns the page's clock at that point. */
async function ready({ page }: App): Promise<number> {
  await page.waitForFunction(() => window.__deps?.isReady() === true, undefined, { polling: 20 })
  return page.evaluate(
    () =>
      new Promise<number>((resolve) =>
        requestAnimationFrame(() => setTimeout(() => resolve(performance.now()))),
      ),
  )
}
