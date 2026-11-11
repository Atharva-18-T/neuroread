import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end and accessibility tests.
 *
 * Kept separate from the vitest run: these need the whole application up —
 * database, API and client — where the unit and integration tests need at
 * most a database. Mixing them would make `npm test` fail for the wrong
 * reasons.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : [['list']],

  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
});
