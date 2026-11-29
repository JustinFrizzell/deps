import type { App } from './support/fixtures'
import { editor } from './support/editor'
import { expect, test } from './support/fixtures'

const DOCUMENT = {
  entities: [
    { name: 'raw.a', dependencies: [] },
    { name: 'raw.b', dependencies: [] },
    { name: 'stg.a', dependencies: ['raw.a'] },
    { name: 'stg.b', dependencies: ['raw.b'] },
    { name: 'mart.x', dependencies: ['stg.a', 'stg.b'] },
    { name: 'mart.report', dependencies: ['mart.x'] },
    { name: 'other.source', dependencies: [] },
    { name: 'other.target', dependencies: ['other.source'] },
  ],
}

const controls = (app: App) => app.page.getByRole('toolbar', { name: 'Canvas controls' })
const toggle = (app: App, name: string) => controls(app).getByRole('radio', { name })

async function open(app: App, document: unknown = DOCUMENT) {
  await app.open()
  await app.apply(JSON.stringify(document))
}

async function clickEntity(app: App, id: string) {
  const node = (await app.graph()).nodes.find((n) => n.id === id)!
  await app.page.mouse.click(node.renderedPosition.x, node.renderedPosition.y)
}

async function clickEmptyCanvas(app: App) {
  const { height } = app.page.viewportSize()!
  await app.page.mouse.click(10, height - 10)
}

async function selected(app: App) {
  return (await app.graph()).nodes.filter((n) => n.classes.includes('selected')).map((n) => n.id)
}

async function unfaded(app: App) {
  const { nodes, edges } = await app.graph()
  return {
    nodes: nodes
      .filter((n) => !n.classes.includes('faded'))
      .map((n) => n.id)
      .sort(),
    edges: edges
      .filter((e) => !e.classes.includes('faded'))
      .map((e) => `${e.source}->${e.target}`)
      .sort(),
  }
}

test('clicking an entity selects it; Esc and clicking empty canvas clear it', async ({ app }) => {
  await open(app)

  await clickEntity(app, 'stg.a')
  await expect.poll(() => selected(app)).toEqual(['stg.a'])

  await clickEntity(app, 'mart.x')
  await expect.poll(() => selected(app)).toEqual(['mart.x'])

  await app.page.keyboard.press('Escape')
  await expect.poll(() => selected(app)).toEqual([])

  await clickEntity(app, 'stg.a')
  await expect.poll(() => selected(app)).toEqual(['stg.a'])
  await clickEmptyCanvas(app)
  await expect.poll(() => selected(app)).toEqual([])
})

test('the selected entity has an outline ring', async ({ app }) => {
  await open(app)
  await clickEntity(app, 'stg.a')

  await expect
    .poll(async () => (await app.graph()).nodes.find((n) => n.id === 'stg.a')!.outlineWidth)
    .toBeGreaterThan(0)
  const other = (await app.graph()).nodes.find((n) => n.id === 'mart.x')!
  expect(other.outlineWidth).toBe(0)
})

const TRACE_TOGGLES = ['Upstream', 'Downstream', 'Both directions', 'All connected']

test('trace toggles are disabled until an entity is selected and appear in order', async ({
  app,
}) => {
  await open(app)

  const radios = controls(app).getByRole('radio')
  await expect(radios).toHaveCount(TRACE_TOGGLES.length)
  for (const [i, name] of TRACE_TOGGLES.entries()) {
    await expect(radios.nth(i)).toHaveAccessibleName(name)
    await expect(radios.nth(i)).toBeDisabled()
  }
  await clickEntity(app, 'stg.a')
  for (const name of TRACE_TOGGLES) {
    await expect(toggle(app, name)).toBeEnabled()
  }
})

test('each trace toggle has a tooltip', async ({ app }) => {
  await open(app)
  await clickEntity(app, 'stg.a')

  for (const name of TRACE_TOGGLES) {
    await toggle(app, name).hover()
    await expect(app.page.getByRole('tooltip')).toHaveText(name)
    await app.page.mouse.move(0, 0, { steps: 5 })
    await expect(app.page.getByRole('tooltip')).toBeHidden()
  }
})

test('a trace fades everything else and highlights its edges, without moving the viewport', async ({
  app,
}) => {
  await open(app)
  await clickEntity(app, 'stg.a')
  const before = await app.graph()

  await toggle(app, 'Upstream').click()
  await expect(toggle(app, 'Upstream')).toBeChecked()
  await expect
    .poll(() => unfaded(app))
    .toEqual({ nodes: ['raw.a', 'stg.a'], edges: ['raw.a->stg.a'] })

  const traced = await app.graph()
  const edge = (key: string) => traced.edges.find((e) => `${e.source}->${e.target}` === key)!
  expect(edge('raw.a->stg.a').classes).toContain('traced')
  expect(edge('raw.a->stg.a').width).toBeGreaterThan(edge('stg.a->mart.x').width)
  expect(edge('raw.a->stg.a').lineColour).not.toEqual(edge('stg.b->mart.x').lineColour)
  // Faded entities use a solid muted colour, not opacity.
  const fadedNode = traced.nodes.find((n) => n.id === 'other.source')!
  const plainNode = before.nodes.find((n) => n.id === 'other.source')!
  expect(fadedNode.colours.text).not.toEqual(plainNode.colours.text)
  expect(fadedNode.opacity).toBe(1)

  expect(traced.zoom).toBe(before.zoom)
  expect(traced.pan).toEqual(before.pan)
})

test('switching trace mode replaces the previous one; toggling it off clears the trace', async ({
  app,
}) => {
  await open(app)
  await clickEntity(app, 'stg.a')

  await toggle(app, 'Upstream').click()
  await toggle(app, 'Downstream').click()
  await expect(toggle(app, 'Upstream')).not.toBeChecked()
  await expect(toggle(app, 'Downstream')).toBeChecked()
  await expect
    .poll(() => unfaded(app))
    .toEqual({
      nodes: ['mart.report', 'mart.x', 'stg.a'],
      edges: ['mart.x->mart.report', 'stg.a->mart.x'],
    })

  await toggle(app, 'Both directions').click()
  await expect
    .poll(() => unfaded(app))
    .toEqual({
      nodes: ['mart.report', 'mart.x', 'raw.a', 'stg.a'],
      edges: ['mart.x->mart.report', 'raw.a->stg.a', 'stg.a->mart.x'],
    })

  await toggle(app, 'All connected').click()
  await expect
    .poll(() => unfaded(app))
    .toEqual({
      nodes: ['mart.report', 'mart.x', 'raw.a', 'raw.b', 'stg.a', 'stg.b'],
      edges: [
        'mart.x->mart.report',
        'raw.a->stg.a',
        'raw.b->stg.b',
        'stg.a->mart.x',
        'stg.b->mart.x',
      ],
    })

  // The trace follows a new selection.
  await clickEntity(app, 'other.target')
  await expect
    .poll(async () => (await unfaded(app)).nodes)
    .toEqual(['other.source', 'other.target'])

  await toggle(app, 'All connected').click()
  await expect(toggle(app, 'All connected')).not.toBeChecked()
  await expect.poll(async () => (await unfaded(app)).nodes).toHaveLength(DOCUMENT.entities.length)
})

test('clearing the selection ends the trace', async ({ app }) => {
  await open(app)
  await clickEntity(app, 'stg.a')
  await toggle(app, 'Upstream').click()
  // An open tooltip takes the first Esc, so leave the toolbar first.
  await app.page.mouse.move(0, 0, { steps: 5 })
  await expect(app.page.getByRole('tooltip')).toBeHidden()

  await app.page.keyboard.press('Escape')

  await expect(toggle(app, 'Upstream')).toBeDisabled()
  await expect(toggle(app, 'Upstream')).not.toBeChecked()
  await expect.poll(async () => (await unfaded(app)).nodes).toHaveLength(DOCUMENT.entities.length)
})

test('after Apply the selection and trace are kept if the entity still exists', async ({ app }) => {
  await open(app)
  await clickEntity(app, 'stg.a')
  await toggle(app, 'Downstream').click()

  const edit = editor(app.page)
  // Esc closes the dialog without clearing the selection.
  await edit.open()
  await app.page.keyboard.press('Escape')
  await expect(edit.dialog).toBeHidden()
  await expect.poll(() => selected(app)).toEqual(['stg.a'])

  const extended = {
    entities: [...DOCUMENT.entities, { name: 'mart.extra', dependencies: ['stg.a'] }],
  }
  await edit.open()
  await edit.replaceText(JSON.stringify(extended))
  await edit.apply.click()
  await expect(edit.dialog).toBeHidden()

  await expect.poll(() => selected(app)).toEqual(['stg.a'])
  await expect(toggle(app, 'Downstream')).toBeChecked()
  await expect
    .poll(async () => (await unfaded(app)).nodes)
    .toEqual(['mart.extra', 'mart.report', 'mart.x', 'stg.a'])
})

test('after Apply the selection is cleared if the entity is gone', async ({ app }) => {
  await open(app)
  await clickEntity(app, 'stg.a')
  await toggle(app, 'Upstream').click()

  const entities = DOCUMENT.entities
    .filter((e) => e.name !== 'stg.a')
    .map((e) => ({ ...e, dependencies: e.dependencies.filter((d) => d !== 'stg.a') }))
  const edit = editor(app.page)
  await edit.open()
  await edit.replaceText(JSON.stringify({ entities }))
  await edit.apply.click()

  await expect.poll(() => selected(app)).toEqual([])
  await expect(toggle(app, 'Upstream')).toBeDisabled()
  await expect
    .poll(async () => (await unfaded(app)).nodes)
    .toHaveLength(DOCUMENT.entities.length - 1)
})

test('a node size change keeps the selection and trace', async ({ app }) => {
  await open(app)
  await clickEntity(app, 'stg.a')
  await toggle(app, 'Upstream').click()
  const before = await app.graph()

  await app.page.getByRole('button', { name: 'Settings' }).click()
  const settings = app.page.getByRole('dialog', { name: 'Settings' })
  await settings.getByRole('radio', { name: 'Large' }).click()
  await expect
    .poll(async () => {
      const after = await app.graph()
      const width = (g: typeof after) =>
        g.nodes.find((n) => n.id === 'stg.a')!.renderedWidth / g.zoom
      return after.ready && width(after) > width(before) + 5
    })
    .toBe(true)
  // Esc closes the Settings panel without clearing the selection.
  await app.page.keyboard.press('Escape')
  await expect(settings).toBeHidden()

  await expect.poll(() => selected(app)).toEqual(['stg.a'])
  await expect
    .poll(() => unfaded(app))
    .toEqual({ nodes: ['raw.a', 'stg.a'], edges: ['raw.a->stg.a'] })
})
