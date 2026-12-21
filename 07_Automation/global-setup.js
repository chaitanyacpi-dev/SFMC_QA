// Reuses the saved Salesforce session (.auth/state.json). If it is missing or expired, logs in with
// ADMIN_USER / ADMIN_PASS from the project-root .env and saves the new session.
// Never logs out and never clears cookies.
const fs = require('fs');
const path = require('path');
const { chromium } = require('@playwright/test');
const { LoginPage } = require('./pages/LoginPage');
const { LOGIN_URL, credentials } = require('./utils/env');

async function sessionIsValid(page, loginPage, baseURL) {
  await page.goto(`${baseURL}/lightning/page/home`, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  // Lightning redirects an expired session to the login page.
  await Promise.race([
    loginPage.appHeader.waitFor({ state: 'visible', timeout: 45_000 }),
    loginPage.username.waitFor({ state: 'attached', timeout: 45_000 }),
  ]).catch(() => {});
  return page.url().includes('/lightning/') && (await loginPage.appHeader.isVisible());
}

module.exports = async (config) => {
  const { baseURL, storageState } = config.projects[0].use;
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({
      locale: 'en-US',
      ...(fs.existsSync(storageState) ? { storageState } : {}),
    });
    const page = await context.newPage();
    const loginPage = new LoginPage(page);
    if (await sessionIsValid(page, loginPage, baseURL)) {
      console.log('Saved session is valid.');
      return;
    }
    console.log('No valid session: logging in.');
    const { username, password } = credentials();
    await loginPage.login(LOGIN_URL, username, password);
    fs.mkdirSync(path.dirname(storageState), { recursive: true });
    await context.storageState({ path: storageState });
    console.log('Logged in; session saved to .auth/state.json.');
  } finally {
    await browser.close();
  }
};
