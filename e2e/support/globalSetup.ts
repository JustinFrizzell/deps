import fs from 'node:fs'
import { ARTIFACT_PATH } from './artifact'

export default function globalSetup() {
  if (!fs.existsSync(ARTIFACT_PATH)) {
    throw new Error(`${ARTIFACT_PATH} not found. Run \`pnpm build\` before \`pnpm e2e\`.`)
  }
}
