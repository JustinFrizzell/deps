import fs from 'node:fs'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const OUTPUT_FILE = 'deps.html'
const INJECTION_PLACEHOLDERS = ['/*DEPS_DATA*/', '/*DEPS_BEFORE_DATA*/']

const { version } = JSON.parse(
  fs.readFileSync(path.resolve(import.meta.dirname, 'package.json'), 'utf8'),
) as { version: string }

const CSP = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  'font-src data:',
  'img-src data: blob:',
  'worker-src blob:',
  "connect-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

// Build only: a strict CSP would block the dev server's client and HMR socket. Inserted as a
// literal string because Vite's tag injection escapes quotes, which trips singlefile's CSP check.
const csp = (): Plugin => ({
  name: 'deps:csp',
  apply: 'build',
  transformIndexHtml: (html) =>
    html.replace(
      '<head>',
      `<head>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
    ),
})

// The manifest version, read at runtime by the logo tooltip. A meta tag survives Document injection.
const versionMeta = (): Plugin => ({
  name: 'deps:version-meta',
  transformIndexHtml: () => [
    { tag: 'meta', attrs: { name: 'deps-version', content: version }, injectTo: 'head-prepend' },
  ],
})

// Renames the artifact and fails the build unless it is one self-contained file (ADR 0001).
const singleFileArtifact = (): Plugin => {
  let outDir = 'dist'
  return {
    name: 'deps:single-file-artifact',
    apply: 'build',
    enforce: 'post',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir)
    },
    closeBundle() {
      const files = fs.readdirSync(outDir, { recursive: true, withFileTypes: true })
      const emitted = files.filter((f) => f.isFile()).map((f) => f.name)
      if (emitted.length !== 1 || emitted[0] !== 'index.html') {
        throw new Error(`Expected only index.html in ${outDir}, found: ${emitted.join(', ')}`)
      }
      const html = fs.readFileSync(path.join(outDir, 'index.html'), 'utf8')
      const external = html.match(/<(script|link|img)\b[^>]*\b(src|href)=["'](?!data:)[^"']+/gi)
      if (external) throw new Error(`Build references external resources: ${external.join(', ')}`)
      // Data owners replace the first occurrence, so each placeholder must appear exactly once.
      for (const placeholder of INJECTION_PLACEHOLDERS) {
        const count = html.split(placeholder).length - 1
        if (count !== 1) {
          throw new Error(`Expected the placeholder ${placeholder} exactly once, found ${count}`)
        }
      }
      fs.renameSync(path.join(outDir, 'index.html'), path.join(outDir, OUTPUT_FILE))
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    csp(),
    versionMeta(),
    viteSingleFile({ removeViteModuleLoader: true }),
    singleFileArtifact(),
  ],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
})
