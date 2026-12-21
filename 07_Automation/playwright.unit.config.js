// @ts-check
// Tests of the framework itself (npm.cmd run test:unit). Separate config: no login and no Salesforce.
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests/unit',
  outputDir: './test-results-unit',
  reporter: 'list',
});
