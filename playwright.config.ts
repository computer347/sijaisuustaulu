import { defineConfig } from '@playwright/test'

// Same fixed port as `npm run dev`: reuses a running dev server, or starts one.
const PORT = 5180

export default defineConfig({
  testDir: 'e2e',
  use: { baseURL: `http://127.0.0.1:${PORT}`, viewport: { width: 1440, height: 900 } },
  webServer: { command: `npx vite --host 127.0.0.1 --port ${PORT} --strictPort`, url: `http://127.0.0.1:${PORT}`, reuseExistingServer: true },
})
