import { editor } from './support/editor'
import { expect, test } from './support/fixtures'

const DUPLICATE_NAME = [
  '{',
  '  "entities": [',
  '    { "name": "raw.orders", "dependencies": [] },',
  '    { "name": "mart.orders", "dependencies": ["raw.orders"] },',
  '    { "name": "raw.orders", "dependencies": [] }',
  '  ]',
  '}',
].join('\n')

test('a Validation error is underlined and listed, and blocks Apply', async ({ app }) => {
  await app.open()
  const before = await app.graph()
  const edit = editor(app.page)
  await edit.open()

  await edit.replaceText(DUPLICATE_NAME)

  await expect(edit.problems).toContainText('Duplicate entity name "raw.orders"')
  await expect(edit.problems).toContainText('Line 5')
  await expect(edit.dialog.locator('.cm-lintRange-error')).toHaveText('"raw.orders"')
  await expect(edit.apply).toBeDisabled()

  await edit.cancel.click()
  expect((await app.graph()).edges).toEqual(before.edges)
  expect((await app.graph()).nodes.map((n) => n.id)).toEqual(before.nodes.map((n) => n.id))
})

test('clicking an error moves the cursor to it', async ({ app }) => {
  await app.open()
  const edit = editor(app.page)
  await edit.open()
  await edit.replaceText(DUPLICATE_NAME)
  await expect(edit.cursorLine()).toHaveText('7')

  await edit.problems.getByRole('button', { name: /Duplicate entity name/ }).click()

  await expect(edit.cursorLine()).toHaveText('5')
  await app.page.keyboard.type('x')
  expect(await edit.text()).toContain('{ "name": x"raw.orders", "dependencies": [] }')
})

test('Warnings alone are listed as Problems without error styling, and allow Apply', async ({
  app,
}) => {
  await app.open()
  const edit = editor(app.page)
  await edit.open()
  await edit.replaceText(DUPLICATE_NAME)
  const borderColour = () => edit.problems.evaluate((list) => getComputedStyle(list).borderColor)
  const errorBorder = await borderColour()

  const repeated = [
    '{ "entities": [',
    '  { "name": "raw.orders", "dependencies": [] },',
    '  { "name": "mart.orders", "dependencies": ["raw.orders", "raw.orders"] }',
    '] }',
  ].join('\n')
  await edit.replaceText(repeated)

  await expect(edit.problems).toContainText('"mart.orders" already depends on "raw.orders"')
  await expect(edit.dialog.locator('.cm-lintRange-warning')).toHaveText('"raw.orders"')
  await expect(edit.apply).toBeEnabled()
  expect(await borderColour()).not.toEqual(errorBorder)
})
