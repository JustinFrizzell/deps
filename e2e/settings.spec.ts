import { editor } from './support/editor'
import { expect, test, type App } from './support/fixtures'

/** Each node's model size: rendered size divided by zoom, so fitting doesn't affect it. */
async function nodeSizes(app: App) {
  const { ready, zoom, nodes } = await app.graph()
  if (!ready) return null
  return Object.fromEntries(
    nodes.map((n) => [
      n.id,
      { label: n.label, w: n.renderedWidth / zoom, h: n.renderedHeight / zoom },
    ]),
  )
}

test('nodes show only the Display name, clamp width to 200-300px, and leading-ellipsis long names', async ({
  app,
}) => {
  await app.open()
  const longName = 'warehouse.gold.enterprise_customer_lifetime_value_monthly_rollup_summary'
  await app.apply(
    JSON.stringify({
      entities: [
        { name: 'a', dependencies: [] },
        { name: longName, dependencies: ['a'] },
      ],
    }),
  )

  const sizes = (await nodeSizes(app))!
  expect(sizes.a!.label).toBe('a')
  // Rendered width includes Cytoscape's 1px border around the 200px node box.
  expect(sizes.a!.w).toBeCloseTo(201, 0)

  expect(sizes[longName]!.label.startsWith('…')).toBe(true)
  expect(sizes[longName]!.label.endsWith('summary')).toBe(true)
  expect(sizes[longName]!.w).toBeLessThanOrEqual(302)
  expect(sizes[longName]!.w).toBeGreaterThanOrEqual(200)
  expect(sizes[longName]!.h).toBeCloseTo(sizes.a!.h, 0)
})

test('a bad settings value is a Warning that does not block Apply', async ({ app }) => {
  await app.open()
  const edit = editor(app.page)
  await edit.open()

  await edit.replaceText(
    JSON.stringify({
      entities: [{ name: 'a', dependencies: [] }],
      settings: { fileExtensions: '.dat' },
    }),
  )

  await expect(edit.problems).toContainText('fileExtensions')
  await expect(edit.apply).toBeEnabled()
  await edit.apply.click()
  await expect(edit.dialog).toBeHidden()
  await expect.poll(async () => (await app.graph()).nodes.map((n) => n.id)).toEqual(['a'])
})

test.describe('Clear browser data in Settings', () => {
  test.use({ colorScheme: 'light' })

  test('clears all dep2 localStorage entries and resets the document and theme', async ({
    app,
  }) => {
    await app.open()
    const originalCount = (await app.graph()).nodes.length
    await app.apply(JSON.stringify({ entities: [{ name: 'only_one', dependencies: [] }] }))
    await app.page.getByRole('button', { name: 'Switch to dark theme' }).click()
    await app.page.evaluate(() => {
      localStorage.setItem('dep2:local-edits:other-doc', '{"entities":[]}')
      localStorage.setItem('unrelated-key', 'keep')
    })

    await expect(app.page.locator('html')).toHaveClass(/\bdark\b/)
    await expect.poll(async () => (await app.graph()).nodes.map((n) => n.id)).toEqual(['only_one'])

    await app.page.getByRole('button', { name: 'Settings' }).click()
    await app.page.getByRole('button', { name: 'Clear browser data' }).click()
    const dialog = app.page.getByRole('alertdialog')
    await expect(dialog).toBeVisible()
    await expect(dialog).toContainText('Local edits')
    await expect(dialog).toContainText('theme')
    await dialog.getByRole('button', { name: 'Clear' }).click()

    await expect(app.page.locator('html')).not.toHaveClass(/\bdark\b/)
    await expect.poll(async () => (await app.graph()).nodes.length).toBe(originalCount)
    const remainingKeys = await app.page.evaluate(() => Object.keys(localStorage))
    expect(remainingKeys.filter((k) => k.startsWith('dep2:'))).toEqual([])
    expect(remainingKeys).toContain('unrelated-key')
  })
})
