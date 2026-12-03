import { defineConfig } from '@playwright/test'

// Records the README walkthrough video (converted to a GIF by scripts/make-gif.sh). Not part of the test suite.
export default defineConfig({
  testDir: '.',
  testMatch: 'walkthrough.spec.ts',
  outputDir: '../test-results/walkthrough',
  timeout: 120_000,
  use: {
    baseURL: 'http://127.0.0.1:5180',
    viewport: { width: 1440, height: 900 },
    video: { mode: 'on', size: { width: 1440, height: 900 } },
  },
  webServer: { command: 'npx vite --host 127.0.0.1 --port 5180 --strictPort', url: 'http://127.0.0.1:5180', reuseExistingServer: true },
})
