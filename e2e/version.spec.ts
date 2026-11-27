import fs from 'node:fs'
import path from 'node:path'
import { expect, test } from './support/fixtures'

const { version } = JSON.parse(
  fs.readFileSync(path.resolve(import.meta.dirname, '../package.json'), 'utf8'),
) as { version: string }

test('embeds the package version as a meta tag', async ({ app }) => {
  await app.open()

  await expect(app.page.locator('meta[name="dep2-version"]')).toHaveAttribute('content', version)
})

test('shows the version in the logo tooltip', async ({ app }) => {
  await app.open()

  await app.page.getByRole('banner').getByText('dep2').hover()

  await expect(app.page.getByRole('tooltip')).toContainText(`v${version}`)
})
