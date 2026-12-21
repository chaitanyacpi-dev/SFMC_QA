const { test, expect } = require('../../fixtures/test-fixtures');
const { LOGIN_URL, credentials } = require('../../utils/env');
const { STORAGE_STATE, loggedOutState } = require('../../utils/session');
const nav = require('../../test-data/nav.json');

// Start logged out, in a browser Salesforce recognises. No trace: it would record the password typed into the page.
test.use({ storageState: async ({}, use) => use(loggedOutState()), trace: 'off' });

test.describe('Login & Session', () => {
  test('TC_LGN_001 – Login with valid credentials', { tag: ['@LGN', '@ui', '@smoke'] }, async ({ page, loginPage, homePage }) => {
    const { username, password } = credentials();

    await test.step('1. Open the org URL', async () => {
      await loginPage.goto(LOGIN_URL);
    });
    await test.step('2. Enter valid Username, click Log In / Next', async () => {
      await loginPage.enterUsername(username);
    });
    await test.step('3. Enter valid Password, click Log In', async () => {
      await loginPage.enterPassword(password);
    });
    await test.step('4. If asked to register a phone, click Remind Me Later', async () => {
      await loginPage.finishLogin();
      // Every login replaces the cookie that makes Salesforce trust this browser: keep the new one.
      await page.context().storageState({ path: STORAGE_STATE });
    });
    await test.step('Expected: Home of the app, Developer Edition label and user avatar', async () => {
      await expect(page).toHaveURL(/\/lightning\/page\/home/);
      await expect(homePage.appName).toHaveText(nav.appName);
      await expect(loginPage.developerEditionLabel).toBeVisible();
      await expect(loginPage.userAvatar).toBeVisible();
    });
  });
});
