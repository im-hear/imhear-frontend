import { defineConfig } from '@playwright/test'
import auth from './playwright.auth.config'
export default defineConfig({
  ...auth,
  testDir: '.',
  testMatch: [
    'tests/e2e/auth/*.spec.ts',
    'tests/e2e/docker/*.spec.ts',
    'tests/e2e/app/auth-session.spec.ts',
  ],
  outputDir: 'test-results-auth-docker',
  globalSetup: './tests/e2e/auth/helpers/dockerGuard.ts',
  webServer: undefined,
})
