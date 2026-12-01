import type { Core } from './cytoscape'
import { readThemeTokens } from './themeTokens'

export type ExportScale = 1 | 2 | 4
export const EXPORT_PADDING = 32

export interface GraphExportBounds {
  width: number
  height: number
}

export interface ExportPngOptions {
  scale: ExportScale
  transparent: boolean
}

/** Returns the 1x pixel dimensions of the full currently-drawn graph plus padding, or null if empty. */
export function getExportBounds(cy: Core): GraphExportBounds | null {
  if (cy.elements().empty()) return null
  const box = cy.elements().boundingBox()
  if (box.w <= 0 || box.h <= 0) return null
  return {
    width: Math.ceil(box.w + EXPORT_PADDING * 2),
    height: Math.ceil(box.h + EXPORT_PADDING * 2),
  }
}

/** Renders the full currently-drawn graph (including active visual state) to a padded PNG Blob. */
export async function exportGraphPng(
  cy: Core,
  { scale, transparent }: ExportPngOptions,
): Promise<Blob | null> {
  if (getExportBounds(cy) === null) return null

  const rawBlob = await cy.png({
    output: 'blob-promise',
    full: true,
    scale,
  })

  const bitmap = await createImageBitmap(rawBlob)
  try {
    const pad = EXPORT_PADDING * scale
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width + pad * 2
    canvas.height = bitmap.height + pad * 2
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    if (!transparent) {
      ctx.fillStyle = readThemeTokens().background
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    }
    ctx.drawImage(bitmap, pad, pad)

    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  } finally {
    bitmap.close()
  }
}
