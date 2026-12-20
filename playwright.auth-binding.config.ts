import { defineConfig } from '@playwright/test'
import auth from './playwright.auth.config'
export default defineConfig({
  ...auth,
  testDir: './tests/e2e/auth-binding',
  outputDir: 'test-results-auth-binding',
  globalSetup: './tests/e2e/auth/helpers/dockerGuard.ts',
  webServer: undefined,
})
