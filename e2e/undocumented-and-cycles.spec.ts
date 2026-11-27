import { editor } from './support/editor'
import { expect, test } from './support/fixtures'

test('a dependency on an unlisted name is drawn as a dashed, italic Undocumented entity', async ({
  app,
}) => {
  await app.open()

  await app.apply(
    JSON.stringify({
      entities: [
        { name: 'raw.orders', dependencies: [] },
        { name: 'mart.orders', dependencies: ['raw.orders', 'raw.customers'] },
      ],
    }),
  )

  const { nodes, edges } = await app.graph()
  const documented = nodes.find((n) => n.id === 'raw.orders')!
  const undocumented = nodes.find((n) => n.id === 'raw.customers')!
  expect(edges).toContainEqual(
    expect.objectContaining({ source: 'raw.customers', target: 'mart.orders' }),
  )
  expect(documented.borderStyle).toBe('solid')
  expect(documented.fontStyle).toBe('normal')
  expect(undocumented.borderStyle).toBe('dashed')
  expect(undocumented.fontStyle).toBe('italic')
  expect(undocumented.colours.background).not.toBe(documented.colours.background)
  expect(undocumented.colours.text).not.toBe(documented.colours.text)
})

test('a cycle is a Validation error with its path, and blocks Apply', async ({ app }) => {
  await app.open()
  const edit = editor(app.page)
  await edit.open()

  await edit.replaceText(
    JSON.stringify({
      entities: [
        { name: 'a', dependencies: ['b'] },
        { name: 'b', dependencies: ['a'] },
      ],
    }),
  )

  await expect(edit.problems).toContainText('Dependencies form a cycle: a → b → a')
  await expect(edit.apply).toBeDisabled()
})
