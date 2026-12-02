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
  const escaped = text.replace(/</g, '\\u003c')
  const injected = html.replace('/*DEPS_DATA*/', () => escaped)
  if (injected === html) throw new Error('The injection placeholder is missing from deps.html')
  const file = testInfo.outputPath(fileName)
  fs.writeFileSync(file, injected)
  return pathToFileURL(file).href
}
