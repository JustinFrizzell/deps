import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

const cytoscapeImports = {
  group: ['cytoscape', 'cytoscape-*', 'cytoscape/*'],
  message: 'Only the graph adapter (src/graph) may import Cytoscape (ADR 0002).',
}

const DOM_GLOBALS = [
  'window',
  'document',
  'navigator',
  'location',
  'localStorage',
  'sessionStorage',
  'HTMLElement',
  'Element',
  'getComputedStyle',
]

export default defineConfig([
  globalIgnores(['dist', 'test-results', 'playwright-report', 'src/components/ui']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    rules: {
      'no-restricted-imports': ['error', { patterns: [cytoscapeImports] }],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['src/graph/**/*.{ts,tsx}'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    // The domain core is pure TypeScript: no React, DOM, Cytoscape or app layers (ADR 0002).
    files: ['src/domain/**/*.ts'],
    languageOptions: { globals: {} },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            cytoscapeImports,
            {
              group: ['react', 'react-*', 'react/*', '@radix-ui/*', 'radix-ui', 'lucide-react'],
              message: 'The domain core must not depend on React or UI libraries (ADR 0002).',
            },
            {
              group: ['@/*', '../*', '!@/domain', '!@/domain/*'],
              message: 'The domain core must not import other app layers (ADR 0002).',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        ...DOM_GLOBALS.map((name) => ({
          name,
          message: 'The domain core must not touch the DOM (ADR 0002).',
        })),
      ],
    },
  },
  {
    files: ['*.config.ts', 'e2e/**/*.ts', 'bench/**/*.ts'],
    languageOptions: { globals: globals.node },
  },
  prettier,
])
