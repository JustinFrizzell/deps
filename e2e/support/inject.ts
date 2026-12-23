import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import type { TestInfo } from '@playwright/test'
import { ARTIFACT_PATH } from './artifact'

/**
 * Injects `text` into a copy of the built deps.html the way the README tells data owners to,
 * and returns the copy's file:// URL.
 */
export function injectedArtifact(testInfo: TestInfo, fileName: string, text: string): string {
  const html = fs.readFileSync(ARTIFACT_PATH, 'utf8')
  return writeCopy(testInfo, fileName, inject(html, '/*DEPS_DATA*/', text))
}

/**
 * Embeds both Documents of a Comparison in a copy of the built deps.html the way the README tells
 * pipelines to, "before" first, and returns the copy's file:// URL.
 */
export function comparisonArtifact(
  testInfo: TestInfo,
  fileName: string,
  { before, after }: { before: string; after: string },
): string {
  const html = fs.readFileSync(ARTIFACT_PATH, 'utf8')
  const withBefore = inject(html, '/*DEPS_BEFORE_DATA*/', before)
  return writeCopy(testInfo, fileName, inject(withBefore, '/*DEPS_DATA*/', after))
}

function inject(html: string, placeholder: string, text: string): string {
  const escaped = text.replace(/</g, '\\u003c')
  const injected = html.replace(placeholder, () => escaped)
  if (injected === html) throw new Error(`The placeholder ${placeholder} is missing from deps.html`)
  return injected
}

function writeCopy(testInfo: TestInfo, fileName: string, html: string): string {
  const file = testInfo.outputPath(fileName)
  fs.writeFileSync(file, html)
  return pathToFileURL(file).href
}
