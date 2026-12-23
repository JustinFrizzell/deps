import { entityCard } from './support/comparison'
import { documentText } from './support/doc'
import { expect, test, type App } from './support/fixtures'
import { comparisonArtifact } from './support/inject'
import { nodeIds } from './support/queries'

type Point = { x: number; y: number }
/** `src.a` and `src.b` are altered. Both reach the "mart." entities; only `src.a` the "stg." ones. */
const BEFORE = {
  'raw.up': [],
  'src.a': [],
  'src.b': [],
  'stg.one': ['src.a'],
  'stg.two': ['stg.one'],
  'mart.join': ['stg.two', 'src.b'],
  'mart.clean': ['mart.join'],
  'dash.sales': ['mart.clean'],
  'export.sales': ['mart.clean'],
}
const AFTER = { ...BEFORE, 'src.a': ['raw.up'], 'src.b': ['raw.up'] }
const MART = ['mart.join', 'mart.clean', 'dash.sales', 'export.sales']

const card = (app: App) => app.page.getByRole('complementary', { name: 'Affected entities' })
const list = (app: App, name: string) => card(app).getByRole('list', { name })
const pin = (app: App) => card(app).getByRole('button', { name: 'Pin card' })
const groupNode = async (app: App, members: string[]) => {
  const { nodes } = await app.graph()
  return nodes.find((n) => n.members?.join() === members.join())!
}
const hover = async (app: App, { renderedPosition: { x, y } }: { renderedPosition: Point }) => {
  await app.page.mouse.move(x, y, { steps: 3 })
}
const openComparison = (app: App, info: Parameters<typeof comparisonArtifact>[0]) =>
  app.open(
    comparisonArtifact(info, 'card.html', {
      before: documentText(BEFORE),
      after: documentText(AFTER),
    }),
  )

test("a group's card names its causes and lists the final entities before the rest", async ({
  app,
}, info) => {
  await openComparison(app, info)
  await hover(app, await groupNode(app, MART))

  await expect(card(app).getByRole('heading', { level: 2 })).toHaveText('4 Affected')
  await expect(list(app, 'Caused by').getByRole('button')).toHaveText([/a$/, /b$/])
  await expect(card(app).getByRole('button', { name: 'src.a, altered' })).toBeVisible()
  await expect(card(app).getByRole('button', { name: 'src.b, altered' })).toBeVisible()

  await expect(card(app).getByRole('heading', { name: '2 final entities' })).toBeVisible()
  await expect(list(app, 'Final entities').getByRole('button')).toHaveText(['sales', 'sales'])
  await expect(card(app).getByRole('button', { name: 'dash.sales' })).toBeVisible()
  await expect(card(app).getByRole('button', { name: 'export.sales' })).toBeVisible()

  await expect(list(app, 'In between')).toBeHidden()
  await card(app).getByText('2 in between').click()
  await expect(list(app, 'In between').getByRole('button')).toHaveText(['join', 'clean'])
  expect(app.errors).toEqual([])
})

test('the card leaves out what it has nothing for, and lists final entities outside the group', async ({
  app,
}, info) => {
  const before = { up: [], a: [], b: [], x: ['a'], end: ['x', 'b'] }
  const after = { ...before, a: ['up'], b: ['up'] }
  await app.open(
    comparisonArtifact(info, 'folds.html', {
      before: documentText(before),
      after: documentText(after),
    }),
  )
  await hover(app, await groupNode(app, ['end']))
  await expect(card(app).getByRole('heading', { name: '1 final entity' })).toBeVisible()
  await expect(card(app).getByText('in between')).toHaveCount(0)

  await card(app).getByRole('button', { name: 'Close card' }).click()
  await hover(app, await groupNode(app, ['x']))
  await expect(card(app).getByRole('heading', { name: /final/ })).toHaveText([
    '1 final entity outside this group',
  ])
  await expect(list(app, 'Final entities outside this group').getByRole('button')).toHaveText([
    'end',
  ])
  await expect(card(app).getByText('1 in between')).toBeVisible()
})

/** Whether the entity is selected, in the middle of the window and not behind the card. */
const expectPicked = async (app: App, id: string) => {
  const { width, height } = app.page.viewportSize()!
  await expect
    .poll(async () => {
      const node = (await app.graph()).nodes.find((n) => n.id === id)
      if (!node) return null
      const { x, y } = node.renderedPosition
      return node.outlineWidth > 0 && Math.hypot(x - width / 2, y - height / 2) < 2
    })
    .toBe(true)
  const box = (await card(app).boundingBox())!
  expect(overlaps(box, { x: width / 2, y: height / 2, width: 1, height: 1 })).toBe(false)
}

type Box = Point & { width: number; height: number }
const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

test('picking an entity on the card expands the group and centres on it', async ({ app }, info) => {
  await openComparison(app, info)
  await hover(app, await groupNode(app, MART))
  await card(app).getByRole('button', { name: 'export.sales' }).click()
  await expectPicked(app, 'export.sales')
  expect(await nodeIds(app)).toEqual(expect.arrayContaining(MART))

  // The card stays, so that the reviewer can go through the list.
  await card(app).getByText('2 in between').click()
  await card(app).getByRole('button', { name: 'mart.join' }).click()
  await expectPicked(app, 'mart.join')
  await card(app).getByRole('button', { name: 'src.b, altered' }).click()
  await expectPicked(app, 'src.b')
})

test('a final entity outside the group shows its mark and can be picked like any other', async ({
  app,
}, info) => {
  // `m` reaches `x`, which is changed, and `y`, which is in a group with other causes.
  const before = { up: [], a: [], b: [], m: ['a'], dash: ['m', 'b'], x: ['m'], y: ['m', 'b'] }
  const after = { ...before, a: ['up'], b: ['up'], x: ['m', 'up'] }
  await app.open(
    comparisonArtifact(info, 'outside.html', {
      before: documentText(before),
      after: documentText(after),
    }),
  )
  await hover(app, await groupNode(app, ['m']))
  const outside = list(app, 'Final entities outside this group').getByRole('button')
  await expect(outside).toHaveText(['dash', '~x', 'y'])
  await expect(outside.nth(1)).toHaveAccessibleName('x, altered')

  await outside.nth(0).click()
  await expectPicked(app, 'dash')
  expect(await nodeIds(app)).toEqual(expect.arrayContaining(['dash', 'y']))
  await outside.nth(1).click()
  await expectPicked(app, 'x')
})

test('the card can be pinned, dragged and closed', async ({ app }, info) => {
  const { page } = app
  await openComparison(app, info)
  await hover(app, await groupNode(app, MART))
  await pin(app).click()
  await hover(app, await groupNode(app, ['stg.one', 'stg.two']))
  await expect(card(app).getByRole('heading', { level: 2 })).toHaveText('4 Affected')
  await pin(app).click()
  await hover(
    app,
    (await app.graph()).nodes.find((n) => n.id === 'src.a')!,
  )
  await expect(entityCard(app).getByRole('heading', { level: 2 })).toHaveText('a')
  await expect(card(app)).toHaveCount(0)

  // The entity's card is where the group is.
  await entityCard(app).getByRole('button', { name: 'Close card' }).click()
  await hover(app, await groupNode(app, MART))
  const heading = (await card(app).getByRole('heading', { level: 2 }).boundingBox())!
  const from = (await card(app).boundingBox())!
  await page.mouse.move(heading.x + 5, heading.y + 5, { steps: 3 })
  await page.mouse.down()
  await page.mouse.move(heading.x + 5 - from.x + 20, heading.y + 5 - from.y + 400, { steps: 5 })
  await page.mouse.up()
  const dropped = (await card(app).boundingBox())!
  expect([Math.round(dropped.x), Math.round(dropped.y)]).toEqual([20, 400])

  await card(app).getByRole('button', { name: 'Close card' }).click()
  await expect(card(app)).toHaveCount(0)
  await hover(app, await groupNode(app, ['stg.one', 'stg.two']))
  await expect(card(app).getByRole('heading', { level: 2 })).toHaveText('2 Affected')
})

const boxOf = (node: Awaited<ReturnType<typeof groupNode>>): Box => ({
  x: node.renderedPosition.x - node.renderedWidth / 2,
  y: node.renderedPosition.y - node.renderedHeight / 2,
  width: node.renderedWidth,
  height: node.renderedHeight,
})

/** Drags the canvas from empty space, however far, so that the group's centre is at `to`. */
async function moveGroupTo(app: App, members: string[], to: Point) {
  const { page } = app
  const { width, height } = page.viewportSize()!
  const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max)
  for (let i = 0; i < 20; i++) {
    const { x, y } = (await groupNode(app, members)).renderedPosition
    const [dx, dy] = [to.x - x, to.y - y]
    // Cytoscape takes a drag this short for a click.
    if (Math.hypot(dx, dy) < 5) return
    const start = await emptySpot(app, { x: dx > 0 ? 0 : width, y: dy > 0 ? 0 : height })
    await page.mouse.move(start.x, start.y)
    await page.mouse.down()
    const end = { x: clamp(start.x + dx, width - 1), y: clamp(start.y + dy, height - 1) }
    await page.mouse.move(end.x, end.y, { steps: 4 })
    await page.mouse.up()
  }
  throw new Error(`The group did not reach ${JSON.stringify(to)}`)
}

/** Points all over the window that reach the canvas, not a card or control. */
const canvasPoints = (app: App) =>
  app.page.evaluate(() => {
    const found: { x: number; y: number }[] = []
    for (let x = 6; x < innerWidth; x += 12) {
      for (let y = 6; y < innerHeight; y += 12) {
        if (document.elementFromPoint(x, y)?.tagName === 'CANVAS') found.push({ x, y })
      }
    }
    return found
  })

const nearest = (points: Point[], to: Point) => {
  const distance = ({ x, y }: Point) => Math.hypot(x - to.x, y - to.y)
  return points.sort((a, b) => distance(a) - distance(b))[0]
}
const around = ({ x, y }: Point): Box => ({ x: x - 4, y: y - 4, width: 8, height: 8 })

/** The point nearest to `near` that is on the canvas, with no entity there. */
async function emptySpot(app: App, near: Point): Promise<Point> {
  const boxes = (await app.graph()).nodes.map(boxOf)
  const free = (await canvasPoints(app)).filter((p) => !boxes.some((b) => overlaps(around(p), b)))
  return nearest(free, near)!
}

/** The point nearest to the middle of the group where nothing covers it, if there is one. */
async function pointOn(app: App, members: string[]): Promise<Point | undefined> {
  const node = await groupNode(app, members)
  const { x, y, width, height } = boxOf(node)
  const inside = (p: Point) =>
    p.x > x + 4 && p.x < x + width - 4 && p.y > y + 4 && p.y < y + height - 4
  return nearest((await canvasPoints(app)).filter(inside), node.renderedPosition)
}

/** Zooms with the wheel, around the pointer. */
const zoomInFully = (app: App) =>
  expect
    .poll(
      async () => {
        await app.page.mouse.wheel(0, -200)
        return (await app.graph()).zoom
      },
      { intervals: [20], timeout: 15_000 },
    )
    .toBe(3)

const zoomTo = async (app: App, zoom: number) => {
  while ((await app.graph()).zoom < zoom) {
    const { zoom: before } = await app.graph()
    await app.page.getByRole('button', { name: 'Zoom in' }).click()
    await expect.poll(async () => (await app.graph()).zoom).toBeGreaterThan(before * 1.1)
  }
}

for (const [name, size] of Object.entries({
  usual: { width: 1280, height: 720 },
  small: { width: 640, height: 420 },
  tiny: { width: 360, height: 360 },
})) {
  test(`a group is never under its card, wherever it is in a ${name} window`, async ({
    app,
  }, info) => {
    test.slow()
    const { page } = app
    await page.setViewportSize(size)
    await openComparison(app, info)
    const { width, height } = size
    let tried = 0
    // Fitting the graph into a tiny window makes the group too small to aim at.
    await zoomTo(app, 0.5)
    const { renderedWidth, renderedHeight } = await groupNode(app, MART)
    const [w, h] = [renderedWidth / 2 + 4, renderedHeight / 2 + 4]
    // Half outside the window at the edges, then just inside it, then where the card usually opens.
    for (const [xs, ys] of [
      [
        [0, width / 2, width],
        [0, height / 2, height],
      ],
      [
        [w, width / 2, width - w],
        [h, height / 2, height - h],
      ],
      [[Math.max(width - 250, width * 0.75)], [100, 200]],
    ] as const) {
      for (const x of xs) {
        for (const y of ys) {
          await moveGroupTo(app, MART, { x, y })
          // Dragging may have opened a card on the way.
          await page.keyboard.press('Escape')
          // The viewer's own controls can cover it, which has nothing to do with the card.
          const visible = await pointOn(app, MART)
          if (!visible) continue
          tried++
          await page.mouse.move(visible.x, visible.y, { steps: 2 })
          await expect(card(app)).toBeVisible()
          const box = (await card(app).boundingBox())!
          const where = `group at ${x},${y}, card at ${JSON.stringify(box)}`
          expect(overlaps(box, boxOf(await groupNode(app, MART))), where).toBe(false)
          expect(box.x >= 0 && box.x + box.width <= width, where).toBe(true)
          expect(box.y >= 0 && box.y + box.height <= height, where).toBe(true)
          await page.keyboard.press('Escape')
        }
      }
    }
    expect(tried).toBeGreaterThan(8)

    // The last place was under the card's usual one.
    const away = await emptySpot(app, { x: 0, y: height })
    await page.mouse.move(away.x, away.y, { steps: 2 })
    await page.keyboard.press('Escape')
    const { x, y } = (await pointOn(app, MART))!
    await page.mouse.move(x, y, { steps: 2 })
    await expect(card(app)).toBeVisible()
    await page.mouse.click(x, y)
    await expect.poll(async () => (await nodeIds(app)).length).toBe(8)
    expect(app.errors).toEqual([])
  })
}

test('a group too big for the card to fit beside it can still be clicked', async ({
  app,
}, info) => {
  const { page } = app
  await page.setViewportSize({ width: 360, height: 300 })
  await openComparison(app, info)
  await moveGroupTo(app, MART, { x: 260, y: 160 })
  const { x, y } = (await pointOn(app, MART))!
  await page.mouse.move(x, y, { steps: 3 })
  await expect(card(app)).toBeVisible()
  // The group grows under the pointer, while its card is showing.
  await zoomInFully(app)

  // No room is left, so the card is over the group, but lets the click through.
  const node = boxOf(await groupNode(app, MART))
  expect(overlaps((await card(app).boundingBox())!, node)).toBe(true)
  await page.mouse.click(x, y)
  await expect.poll(async () => (await nodeIds(app)).length).toBe(8)
})

test('the card keeps clear of a group that grows, and does not grow over it', async ({
  app,
}, info) => {
  const { page } = app
  await openComparison(app, info)
  await moveGroupTo(app, MART, { x: 1030, y: 480 })
  await hover(app, await groupNode(app, MART))
  const clear = async () =>
    !overlaps((await card(app).boundingBox())!, boxOf(await groupNode(app, MART)))
  expect(await clear()).toBe(true)
  await card(app).getByText('2 in between').click()
  await expect(list(app, 'In between')).toBeVisible()
  expect(await clear()).toBe(true)

  await hover(app, await groupNode(app, MART))
  await zoomInFully(app)
  expect(await clear()).toBe(true)
  const { x, y } = (await groupNode(app, MART)).renderedPosition
  await page.mouse.click(Math.min(x, 1270), y)
  await expect.poll(async () => (await nodeIds(app)).length).toBe(8)
})

test('with the filter off, the card follows the Changes shown and names only the causes', async ({
  app,
}, info) => {
  const { page } = app
  const entity = (name: string, dependencies: string[], extra = {}) => ({
    name,
    dependencies,
    ...extra,
  })
  const doc = (changed: boolean) =>
    JSON.stringify({
      entities: [
        entity('up', []),
        entity('a', changed ? ['up'] : []),
        entity('owned', [], { owner: changed ? 'new' : 'old' }),
        // Its description doesn't make `end` Affected, but it is on the way there.
        entity('described', ['a'], { description: changed ? 'new' : 'old' }),
        entity('end', ['described']),
        entity('owned.end', ['owned']),
      ],
    })
  await app.open(comparisonArtifact(info, 'filter.html', { before: doc(false), after: doc(true) }))
  await hover(app, await groupNode(app, ['described', 'end']))
  await expect(card(app).getByRole('heading', { level: 2 })).toHaveText('2 Affected')
  await expect(card(app).getByRole('button', { name: 'end', exact: true })).toBeVisible()

  // The same causes, so the same group, but `described` now has a Change of its own.
  await page.getByRole('switch', { name: 'Structure only' }).click()
  await expect(card(app).getByRole('heading', { level: 2 })).toHaveText('1 Affected')
  await expect(list(app, 'Caused by').getByRole('button')).toHaveText([/a$/])

  await card(app).getByRole('button', { name: 'Close card' }).click()
  await hover(app, await groupNode(app, ['owned.end']))
  await expect(card(app).getByRole('button', { name: 'owned, altered' })).toBeVisible()
  await expect(list(app, 'Caused by').getByRole('button')).toHaveCount(1)
})
