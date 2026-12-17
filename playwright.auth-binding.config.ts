import { defineConfig } from '@playwright/test'
import auth from './playwright.auth.config'
export default defineConfig({
  ...auth,
  testDir: './e2e-auth-binding',
  outputDir: 'test-results-auth-binding',
  globalSetup: './e2e-auth/helpers/dockerGuard.ts',
  webServer: undefined,
})
