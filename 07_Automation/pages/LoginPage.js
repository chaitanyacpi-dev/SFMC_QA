/**
 * Salesforce login: username page -> password page -> optional "Register Your Mobile Phone" page -> Home.
 * Used by global-setup.js (session for all tests) and tests/ui/login.spec.js (TC_LGN_001).
 */
class LoginPage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    this.username = page.locator('#username');
    this.password = page.locator('#password');
    this.loginButton = page.locator('#Login');
    this.error = page.locator('#error').filter({ visible: true });
    // "Register Your Mobile Phone" page. Never use "I Don't Want to Register My Phone": it is permanent.
    this.remindMeLater = page.getByRole('link', { name: 'Remind Me Later', exact: true });
    this.appHeader = page.locator('one-appnav, .appName').first();
    this.developerEditionLabel = page.getByText('Developer Edition', { exact: true }).filter({ visible: true }).first();
    this.userAvatar = page.getByRole('button', { name: /view profile/i }).first();
  }

  async goto(loginUrl) {
    await this.page.goto(loginUrl, { waitUntil: 'domcontentloaded' });
    await this.username.waitFor({ state: 'visible' });
  }

  async enterUsername(username) {
    await this.username.fill(username);
    // The password is on a second page; on a one-page login form it is already visible.
    if (!(await this.password.isVisible())) await this.loginButton.click();
    await this.password.waitFor({ state: 'visible' });
  }

  /** Submits once only: repeated wrong passwords can lock the user out. */
  async enterPassword(password) {
    // Not fill(): Playwright writes fill() values into the HTML report and the trace.
    await this.password.evaluate((el, value) => {
      el.value = value;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }, password);
    await this.loginButton.click();
  }

  /** Click "Remind Me Later" if Salesforce asks for a phone number, then wait for Lightning. */
  async finishLogin({ timeout = 90_000, waitForCode = false } = {}) {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      const url = this.page.url();
      if (url.includes('/lightning/') && (await this.appHeader.isVisible())) return;
      if (await this.remindMeLater.isVisible()) {
        await this.remindMeLater.click();
        await this.remindMeLater.waitFor({ state: 'hidden' });
      } else if (!waitForCode && /\/_ui\/identity\/verification\//i.test(url)) {
        throw new Error('Salesforce asks for a verification code: run "npm run login" and type the code in the window (see README).');
      } else if (await this.error.isVisible()) {
        throw new Error(`Login refused: ${(await this.error.innerText()).trim()}`);
      }
      await this.page.waitForTimeout(500);
    }
    const { host, pathname } = new URL(this.page.url());
    throw new Error(`Login did not reach Lightning Home (stopped on ${host}${pathname})`);
  }

  async login(loginUrl, username, password, options) {
    await this.goto(loginUrl);
    await this.enterUsername(username);
    await this.enterPassword(password);
    await this.finishLogin(options);
  }
}

module.exports = { LoginPage };
