import { test as base, expect, type Page } from '@playwright/test'
import type { GraphSnapshot } from '../../src/graph/testHandle'
import { ARTIFACT_URL } from './artifact'

export interface App {
  page: Page
  /** Opens the built deps.html (or another copy of it) over file:// and waits for the first layout. */
  open(url?: string): Promise<void>
  /** Reads graph state through the graph adapter's test-only handle. */
  graph(): Promise<GraphSnapshot>
  /** Applies a document through the test handle (not the editor dialog) and waits for the layout. */
  apply(text: string): Promise<void>
  /** Every request the page made, other than file:, data: and blob: URLs. */
  networkRequests: string[]
  /** Console errors and uncaught exceptions, including CSP violations. */
  errors: string[]
}

const LOCAL_SCHEMES = /^(file|data|blob):/

export const test = base.extend<{ app: App }>({
  app: async ({ page }, use) => {
    const networkRequests: string[] = []
    const errors: string[] = []
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text())
    })
    page.on('pageerror', (error) => errors.push(error.message))
    page.on('request', (request) => {
      if (!LOCAL_SCHEMES.test(request.url())) networkRequests.push(request.url())
    })
    // Keeps Playwright intercepting file pickers. Left to waitForEvent, which turns that on and off
    // each time, Firefox sometimes misses the second picker in a test.
    page.on('filechooser', () => {})
    await page.addInitScript(() => {
      window.__DEPS_TEST__ = true
    })
    const graph = () => page.evaluate(() => window.__deps!.snapshot())
    await use({
      page,
      networkRequests,
      errors,
      graph,
      apply: (text) => page.evaluate((t) => window.__deps!.apply(t), text),
      async open(url = ARTIFACT_URL) {
        await page.goto(url)
        await page.waitForFunction(() => window.__deps?.snapshot().ready === true)
      },
    })
  },
})

export { expect }
