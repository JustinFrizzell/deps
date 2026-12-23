import type { Page } from '@playwright/test'
import { downloadFrom, fileMenu } from './support/fileMenu'
import { expect, test } from './support/fixtures'

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function readPngDimensions(buffer: Buffer) {
  expect(buffer.subarray(0, 8)).toEqual(PNG_SIGNATURE)
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
  }
}

async function cornerPixel(page: Page, buffer: Buffer) {
  const dataUrl = `data:image/png;base64,${buffer.toString('base64')}`
  return page.evaluate(async (src) => {
    const img = new Image()
    img.src = src
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = 1
    canvas.height = 1
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(img, 0, 0)
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data
    return { r, g, b, a }
  }, dataUrl)
}

const downloadExport = (page: Page) =>
  downloadFrom(page, () => page.getByRole('button', { name: 'Download PNG' }).click())

test('places the File menu before the theme button and downloads 2x and 1x PNGs', async ({
  app,
}) => {
  await app.open()

  const buttons = app.page.locator('header button')
  const labels = await buttons.evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')))
  const fileIndex = labels.indexOf('File')
  const themeIndex = labels.findIndex((label) => /switch to (light|dark) theme/i.test(label ?? ''))
  expect(fileIndex).toBeGreaterThan(-1)
  expect(fileIndex).toBe(themeIndex - 1)

  await fileMenu(app.page).choose('Export PNG…')
  await expect(app.page.getByRole('radio', { name: '2x' })).toHaveAttribute('aria-checked', 'true')

  const export2x = await downloadExport(app.page)
  expect(export2x.filename).toMatch(/^graph-\d{4}-\d{2}-\d{2}-\d{4}\.png$/)
  const dims2x = readPngDimensions(export2x.buffer)

  // Popover closes after download; reopen and switch to 1x.
  await expect(app.page.getByRole('button', { name: 'Download PNG' })).toBeHidden()
  await fileMenu(app.page).choose('Export PNG…')
  await app.page.getByRole('radio', { name: '1x' }).click()
  const export1x = await downloadExport(app.page)
  const dims1x = readPngDimensions(export1x.buffer)

  expect(dims2x.width).toBeGreaterThan(dims1x.width * 1.8)
  expect(dims2x.height).toBeGreaterThan(dims1x.height * 1.8)
  expect(app.errors).toEqual([])
  expect(app.networkRequests).toEqual([])
})

test('exports solid theme background by default and transparent when toggled', async ({ app }) => {
  await app.open()

  await fileMenu(app.page).choose('Export PNG…')
  await app.page.getByRole('radio', { name: '1x' }).click()
  const solid = await downloadExport(app.page)
  const solidCorner = await cornerPixel(app.page, solid.buffer)
  expect(solidCorner.a).toBe(255)

  await fileMenu(app.page).choose('Export PNG…')
  await app.page.getByRole('switch').click()
  const transparent = await downloadExport(app.page)
  const transparentCorner = await cornerPixel(app.page, transparent.buffer)
  expect(transparentCorner.a).toBe(0)
  expect(app.errors).toEqual([])
})

test('disables Export PNG… when the graph has no entities, but not the File menu', async ({
  app,
}) => {
  await app.open()
  await app.apply(JSON.stringify({ entities: [] }))

  const file = fileMenu(app.page)
  await file.open()

  await expect(file.item('Export PNG…')).toBeDisabled()
  await expect(file.item('Download JSON')).toBeEnabled()
  expect(app.errors).toEqual([])
})

test('the File menu and the PNG options work from the keyboard', async ({ app }) => {
  await app.open()
  const { page } = app
  const file = fileMenu(page)
  const options = page.getByRole('dialog', { name: 'Export PNG' })

  await file.button.focus()
  await page.keyboard.press('Enter')
  await expect(file.item('Open…')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(file.item('Download JSON')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(file.item('Download as HTML viewer')).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(file.item('Export PNG…')).toBeFocused()
  await page.keyboard.press('Enter')

  await expect(file.menu).toBeHidden()
  await expect(options).toBeVisible()
  await expect(options.getByRole('radio', { name: '1x' })).toBeFocused()

  await page.keyboard.press('Escape')
  await expect(options).toBeHidden()
  await expect(file.button).toBeFocused()

  await page.keyboard.press('Enter')
  await page.keyboard.press('Escape')
  await expect(file.menu).toBeHidden()
  await expect(file.button).toBeFocused()
  expect(app.errors).toEqual([])
})

test('one Escape closes a File menu opened before its tooltip could show', async ({ app }) => {
  await app.open()
  const file = fileMenu(app.page)
  // On a busy page, the pointer can reach the button and press it before the tooltip's timer runs.
  await file.button.evaluate((button) => {
    for (const type of ['pointermove', 'pointerdown']) {
      button.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'mouse' }))
    }
  })
  await expect(file.menu).toBeVisible()
  // Timers run in order, so the tooltip's has too.
  await app.page.evaluate(() => new Promise((resolve) => setTimeout(resolve)))
  await app.page.keyboard.press('Escape')
  await expect(file.menu).toBeHidden()
})

test('the File button has a tooltip, except while its menu is open', async ({ app }) => {
  await app.open()
  const file = fileMenu(app.page)
  const tooltip = app.page.getByRole('tooltip')
  await file.button.hover()
  await expect(tooltip).toHaveText('File')
  await file.open()
  await expect(tooltip).toHaveCount(0)
  await app.page.keyboard.press('Escape')
  await expect(file.menu).toBeHidden()
  // It has the focus again.
  await expect(tooltip).toHaveText('File')
})

test('typing in the File menu does not trigger canvas shortcuts', async ({ app }) => {
  await app.open()
  const { page } = app
  const upstream = page.getByRole('radio', { name: 'Upstream' })
  const node = (await app.graph()).nodes[0]!
  await page.mouse.click(node.renderedPosition.x, node.renderedPosition.y)
  await expect(upstream).toBeEnabled()

  await fileMenu(page).open()
  await page.keyboard.press('a')
  await page.keyboard.press('Escape')

  await expect(upstream).toHaveAttribute('aria-checked', 'false')
})
