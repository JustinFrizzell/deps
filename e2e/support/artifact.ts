import path from 'node:path'
import { pathToFileURL } from 'node:url'

export const DIST_DIR = path.resolve(import.meta.dirname, '../../dist')
export const ARTIFACT_PATH = path.join(DIST_DIR, 'deps.html')
export const ARTIFACT_URL = pathToFileURL(ARTIFACT_PATH).href
