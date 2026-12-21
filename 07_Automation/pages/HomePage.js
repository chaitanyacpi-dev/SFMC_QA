const { expect } = require('@playwright/test');
const { BasePage } = require('./BasePage');
const { heal, fallbacksFor } = require('../utils/healing');

/** Home page and the app navigation bar of "Marketing CRM Classic". */
class HomePage extends BasePage {
  constructor(page) {
    super(page);
    this.appName = page.locator('.appName').filter({ visible: true }).first();
    this.navBar = page.getByRole('navigation', { name: 'Global', exact: true });
    this.navTabs = this.navBar.locator('one-app-nav-bar-item-root');
    this.appLauncherButton = heal(
      'button "App Launcher"',
      page.getByRole('button', { name: 'App Launcher', exact: true }),
      page.locator('one-app-launcher-header button'),
    );
    this.appLauncher = page.locator('one-app-launcher-menu');
    this.navHelp = this.navBar.getByRole('button', { name: 'Help', exact: true });
  }

  async goto() {
    await this.open('/lightning/page/home');
  }

  /** Labels of the nav-bar tabs, in display order. */
  async navTabLabels() {
    await this.navTabs.first().waitFor({ state: 'visible' });
    const texts = await this.navTabs.getByRole('link').allInnerTexts();
    return texts.map((t) => t.trim()).filter(Boolean);
  }

  /** True when the Help item is placed to the right of the last nav tab. */
  async helpIsAfterTabs() {
    const last = await this.navTabs.last().boundingBox();
    const help = await this.navHelp.boundingBox();
    return !!(last && help && help.x >= last.x + last.width - 1);
  }

  /** Click a tab in the nav bar (e.g. 'Leads', 'Campaigns', 'Reports'). */
  async openTab(name) {
    await heal(
      `nav tab "${name}"`,
      this.navTabs.getByRole('link', { name, exact: true }),
      this.page.locator(`one-app-nav-bar-item-root a[title="${name}"]`),
    ).click();
    await this.waitForSpinners();
  }

  /** The nav bar item that is highlighted as active. */
  activeTab() {
    return this.navBar.locator('one-app-nav-bar-item-root.slds-is-active').getByRole('link').first();
  }

  /** Heading of a Home page card. */
  card(title) {
    return this.page.getByRole('heading', { name: title }).filter({ visible: true }).first();
  }

  /** A caption (Closed, Open (>70%), Goal) of the Quarterly Performance card. */
  performanceCaption(text) {
    return this.page.locator('article, .slds-card').filter({ hasText: 'Quarterly Performance' }).getByText(text).filter({ visible: true }).first();
  }

  /** Click "Refresh Chart" on Quarterly Performance and wait until Salesforce has sent the new figures. */
  async refreshChart() {
    const button = heal(
      'button "Refresh Chart"',
      this.page.getByRole('button', { name: 'Refresh Chart', exact: true }).filter({ visible: true }).first(),
      ...fallbacksFor.button(this.page, 'Refresh Chart'),
    );
    await button.waitFor();
    await this.waitForSpinners(); // the chart's own first load
    const reply = this.page.waitForResponse((r) => r.url().includes('MyDayHeroChart.getChartData'));
    await button.click();
    await (await reply).finished();
    await this.waitForSpinners();
  }

  /** Amount shown for Closed, Open (>70%) or Goal on the Quarterly Performance card. */
  performanceAmount(label) {
    return this.page.locator('li.metric').filter({ has: this.page.getByText(label, { exact: true }) }).locator('.metricAmount').filter({ visible: true });
  }

  /** A deal, by name, on the "Key Deals - Recent Opportunities" card (the card lists the latest five). */
  keyDeal(name) {
    return this.page.locator('article, .slds-card').filter({ hasText: 'Key Deals - Recent Opportunities' }).filter({ visible: true }).first().getByText(name);
  }

  async openAppLauncher() {
    await this.appLauncherButton.click();
    await this.appLauncher.waitFor({ state: 'visible' });
  }

  async searchAppLauncher(text) {
    await heal(
      'box "Search apps and items..."',
      this.appLauncher.getByPlaceholder('Search apps and items...'),
      this.appLauncher.locator('input[type="search"]'),
    ).fill(text);
    await expect(this.appLauncher).toContainText(`results for "${text}"`);
  }

  appLauncherItem(name) {
    return heal(
      `App Launcher item "${name}"`,
      this.appLauncher.getByRole('option', { name, exact: true }),
      this.appLauncher.locator(`a[data-label="${name}"]`),
    );
  }
}

module.exports = { HomePage };
