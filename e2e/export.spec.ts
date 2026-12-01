import fs from 'node:fs'
import type { Page } from '@playwright/test'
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

async function downloadExport(page: Page) {
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download PNG' }).click(),
  ])
  const filePath = await download.path()
  expect(filePath).not.toBeNull()
  return {
    filename: download.suggestedFilename(),
    buffer: fs.readFileSync(filePath!),
  }
}

test('places Export PNG before the theme button and downloads 2x and 1x PNGs', async ({ app }) => {
  await app.open()

  const buttons = app.page.locator('header button')
  const labels = await buttons.evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')))
  const exportIndex = labels.indexOf('Export PNG')
  const themeIndex = labels.findIndex((label) => /switch to (light|dark) theme/i.test(label ?? ''))
  expect(exportIndex).toBeGreaterThan(-1)
  expect(exportIndex).toBe(themeIndex - 1)

  await app.page.getByRole('button', { name: 'Export PNG' }).click()
  await expect(app.page.getByRole('radio', { name: '2x' })).toHaveAttribute('aria-checked', 'true')

  const export2x = await downloadExport(app.page)
  expect(export2x.filename).toMatch(/^graph-\d{4}-\d{2}-\d{2}-\d{4}\.png$/)
  const dims2x = readPngDimensions(export2x.buffer)

  // Popover closes after download; reopen and switch to 1x.
  await expect(app.page.getByRole('button', { name: 'Download PNG' })).toBeHidden()
  await app.page.getByRole('button', { name: 'Export PNG' }).click()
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

  await app.page.getByRole('button', { name: 'Export PNG' }).click()
  await app.page.getByRole('radio', { name: '1x' }).click()
  const solid = await downloadExport(app.page)
  const solidCorner = await cornerPixel(app.page, solid.buffer)
  expect(solidCorner.a).toBe(255)

  await app.page.getByRole('button', { name: 'Export PNG' }).click()
  await app.page.getByRole('switch').click()
  const transparent = await downloadExport(app.page)
  const transparentCorner = await cornerPixel(app.page, transparent.buffer)
  expect(transparentCorner.a).toBe(0)
  expect(app.errors).toEqual([])
})

test('disables Export PNG when the graph has no entities', async ({ app }) => {
  await app.open()
  await app.apply(JSON.stringify({ entities: [] }))

  await expect(app.page.getByRole('button', { name: 'Export PNG' })).toBeDisabled()
  expect(app.errors).toEqual([])
})
