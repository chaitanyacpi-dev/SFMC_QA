// npm run login: opens a visible Chromium window, enters the .env credentials and waits (10 minutes) for
// you to type the verification code. Then saves .auth/state.json. Needed once, or when Salesforce asks
// for a code again. Keep "Don't ask again" ticked on the code page.
const fs = require('fs');
const path = require('path');
const { chromium } = require('@playwright/test');
const { LoginPage } = require('./pages/LoginPage');
const { LOGIN_URL, credentials } = require('./utils/env');
const { STORAGE_STATE, loggedOutState } = require('./utils/session');

(async () => {
  const { username, password } = credentials();
  const browser = await chromium.launch({ headless: false });
  try {
    const context = await browser.newContext({ storageState: loggedOutState(), locale: 'en-US' });
    const loginPage = new LoginPage(await context.newPage());
    await loginPage.login(LOGIN_URL, username, password, { waitForCode: true, timeout: 600_000 });
    fs.mkdirSync(path.dirname(STORAGE_STATE), { recursive: true });
    await context.storageState({ path: STORAGE_STATE });
    console.log('Logged in; session saved to .auth/state.json.');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
