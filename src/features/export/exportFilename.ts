import type { ExportScale, GraphExportBounds } from '@/graph'

export const EXPORT_SCALES: readonly ExportScale[] = [1, 2, 4]
export const MAX_PNG_DIMENSION = 16_384

export function formatExportFilename(now: Date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}`
  return `graph-${date}-${time}.png`
}

export function scaledDimensions(bounds: GraphExportBounds, scale: ExportScale) {
  const width = Math.round(bounds.width * scale)
  const height = Math.round(bounds.height * scale)
  const exceedsLimit = width > MAX_PNG_DIMENSION || height > MAX_PNG_DIMENSION
  return { width, height, exceedsLimit }
}

/** Returns the preferred scale if it fits within canvas limits, otherwise the highest scale that fits. */
export function resolveValidScale(
  bounds: GraphExportBounds | null,
  preferred: ExportScale,
): ExportScale {
  if (!bounds) return preferred
  if (!scaledDimensions(bounds, preferred).exceedsLimit) return preferred
  for (let i = EXPORT_SCALES.length - 1; i >= 0; i--) {
    const candidate = EXPORT_SCALES[i]
    if (candidate && !scaledDimensions(bounds, candidate).exceedsLimit) return candidate
  }
  return EXPORT_SCALES[0] ?? 1
}
