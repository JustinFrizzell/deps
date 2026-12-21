import { defineConfig, devices } from '@playwright/test'

// The performance benchmark (`pnpm bench`). Not part of CI: timings there are too noisy.
export default defineConfig({
  testDir: './bench',
  testMatch: '*.bench.ts',
  globalSetup: './e2e/support/globalSetup.ts',
  workers: 1,
  timeout: 15 * 60_000,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    // The full browser rather than the headless shell, so canvas drawing uses the GPU.
    channel: 'chromium',
    offline: true,
    // A stuck step fails instead of using up the whole timeout.
    actionTimeout: 30_000,
  },
})
