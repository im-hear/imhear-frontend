import { defineConfig } from '@playwright/test'
import auth from './playwright.auth.config'
export default defineConfig({
  ...auth,
  testDir: '.',
  testMatch: [
    'e2e-auth/*.spec.ts',
    'e2e-docker/*.spec.ts',
    'e2e/auth-session.spec.ts',
  ],
  outputDir: 'test-results-auth-docker',
  globalSetup: './e2e-auth/helpers/dockerGuard.ts',
  webServer: undefined,
})
