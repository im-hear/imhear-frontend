import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests/e2e/pwa',
  outputDir: 'test-results-pwa',
  workers: 1,
  fullyParallel: false,
  forbidOnly: true,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:4173',
    viewport: { width: 390, height: 844 },
    headless: true,
    channel: process.platform === 'win32' ? 'msedge' : undefined,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node tools/pwa-test-server.mjs',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
  },
})
