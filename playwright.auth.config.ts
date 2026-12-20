import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './tests/e2e/auth',
  workers: 1,
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  timeout: 60000,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5173',
    viewport: { width: 390, height: 844 },
    headless: true,
    channel: process.platform === 'win32' ? 'msedge' : undefined,
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run dev -- --host localhost',
    url: 'http://localhost:5173',
    reuseExistingServer: false,
    env: { MARKET_API_TARGET: 'http://127.0.0.1:8081' },
  },
})
