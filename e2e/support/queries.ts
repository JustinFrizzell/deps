import type { Page } from '@playwright/test'
import type { App } from './fixtures'

/** The names of the entities on the canvas, sorted. */
export const nodeIds = async (app: App) => (await app.graph()).nodes.map((n) => n.id).sort()

/** The Local edits indicator, only on the page while there are Local edits. */
export const localEdits = (page: Page) => page.getByRole('region', { name: 'Local edits' })
