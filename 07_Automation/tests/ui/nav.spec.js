const { test, expect } = require('../../fixtures/test-fixtures');
const nav = require('../../test-data/nav.json');

test.describe('Navigation & Home', () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.goto();
  });

  test('TC_NAV_001 – Navigation bar items are displayed', { tag: ['@NAV', '@ui', '@smoke'] }, async ({ homePage }) => {
    await test.step('1. Observe the app nav bar', async () => {
      await expect(homePage.appName).toHaveText(nav.appName);
      expect(await homePage.navTabLabels()).toEqual(nav.navTabs);
      await expect(homePage.navHelp).toBeVisible();
      expect(await homePage.helpIsAfterTabs(), `'${nav.navExtra}' follows the last tab`).toBe(true);
    });
  });

  test('TC_NAV_002 – Each nav tab opens its page', { tag: ['@NAV', '@ui'] }, async ({ page, homePage }) => {
    for (const [tab, url] of Object.entries(nav.TC_NAV_002)) {
      await test.step(`Click ${tab}: its page opens and the tab is active`, async () => {
        await homePage.openTab(tab);
        await expect(page).toHaveURL((u) => u.pathname.startsWith(url));
        await expect(homePage.activeTab()).toHaveText(tab);
        await expect(page).toHaveTitle(/Salesforce/);
      });
    }
  });

  test('TC_NAV_003 – App Launcher finds the Accounts item', { tag: ['@NAV', '@ui'] }, async ({ page, homePage }) => {
    const d = nav.TC_NAV_003;
    await test.step('1. Click App Launcher', async () => homePage.openAppLauncher());
    await test.step(`2. Type '${d.search}' in search`, async () => homePage.searchAppLauncher(d.search));
    await test.step(`3. Click '${d.search}': the list view opens`, async () => {
      await homePage.appLauncherItem(d.search).click();
      await expect(page).toHaveURL((u) => u.pathname === d.url);
      await expect(page).toHaveTitle(/Accounts/);
    });
  });

  test('TC_NAV_004 – App Launcher search with no match', { tag: ['@NAV', '@ui'] }, async ({ homePage, data }) => {
    const d = nav.TC_NAV_004;
    const text = data.fill(d.searchTemplate);
    await test.step('1. Click App Launcher', async () => homePage.openAppLauncher());
    await test.step('2. Type a random string: No results', async () => {
      await homePage.searchAppLauncher(text);
      await expect(homePage.appLauncher).toContainText(`${d.message} for "${text}"`);
      await expect(homePage.appLauncher.getByRole('option')).toHaveCount(0);
    });
  });

  test('TC_NAV_005 – Home page cards are displayed', { tag: ['@NAV', '@ui'] }, async ({ homePage }) => {
    const d = nav.TC_NAV_005;
    await test.step('1. Click Home', async () => homePage.openTab('Home'));
    for (const title of d.cards) {
      // The app uses a curly apostrophe in "Today's Tasks" and a straight one in "Today's Events".
      await test.step(`Card: ${title}`, async () => expect(homePage.card(new RegExp(`^${title.replace("'", "['\u2019]")}$`))).toBeVisible());
    }
    for (const caption of d.performanceCaptions) {
      await test.step(`Quarterly Performance: ${caption}`, async () => expect(homePage.performanceCaption(caption)).toBeVisible());
    }
  });
});
