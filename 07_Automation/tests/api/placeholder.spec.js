const { test } = require('@playwright/test');

// Placeholder for the `api` project (Salesforce REST checks / data setup).
// API calls need an OAuth access token (e.g. from `sf org display`), which is not set up yet.
test.describe('API (placeholder)', () => {
  test.skip(true, 'API tests not implemented yet - needs a Salesforce access token (see README).');
  test('placeholder', async () => {});
});
