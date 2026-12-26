// @ts-check
const { defineConfig, devices } = require('@playwright/test');
const { STORAGE_STATE } = require('./utils/session');

/**
 * SFMC QA - Salesforce Developer Edition (Lightning), app "Marketing CRM Classic".
 * Non-production org only. Tests reuse the session in .auth/state.json; global-setup.js logs in with the
 * .env credentials when it is missing or expired. Only tests/ui/login.spec.js logs in itself.
 */
const BASE_URL = process.env.SF_BASE_URL || 'https://orgfarm-72bcd1bc89-dev-ed.develop.lightning.force.com';

module.exports = defineConfig({
  testDir: './tests',
  globalSetup: require.resolve('./global-setup.js'),
  // Shared org data + heavy Lightning pages: run serially.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  timeout: 240_000,
  expect: { timeout: 15_000 },
  outputDir: './test-results',
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report', open: 'never' }],
    ...(process.env.CI ? [['junit', { outputFile: 'ci-results/ui.xml' }]] : []), // for Jenkins
    ['./reporters/healing-reporter.js'], // prints healed locators, if any
    ['./reporters/run-file-reporter.js'], // active only under record.js
  ],
  use: {
    baseURL: BASE_URL,
    storageState: STORAGE_STATE,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'off',
    actionTimeout: 20_000,
    navigationTimeout: 45_000,
    viewport: { width: 1440, height: 900 },
    locale: 'en-US',
  },
  projects: [
    {
      name: 'ui',
      testDir: './tests/ui',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'api',
      testDir: './tests/api',
    },
  ],
});
