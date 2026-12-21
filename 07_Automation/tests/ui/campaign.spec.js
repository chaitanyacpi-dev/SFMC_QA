const { test, expect } = require('../../fixtures/test-fixtures');
const campaigns = require('../../test-data/campaigns.json');

test.describe('Campaigns', () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.goto();
  });

  // Valid only while the test user is NOT a Marketing User (see Q-02 / review F-12).
  test('TC_CAMP_001 – Non-marketing user cannot create Campaign (list)', { tag: ['@CAMP', '@ui', '@smoke'] }, async ({ homePage, campaignPage }) => {
    await test.step('1. Click Campaigns tab', async () => {
      await homePage.openTab('Campaigns');
    });
    await test.step("Verify: Campaigns list view opens; 'New' button is NOT shown", async () => {
      await campaignPage.waitForListView();
      await expect(campaignPage.listViewPicker).toBeVisible();
      await expect(campaignPage.newButton).toHaveCount(0);
      await expect(campaignPage.newLink).toHaveCount(0);
    });
  });

  // Valid only while the test user is NOT a Marketing User (see Q-02 / review F-12).
  test('TC_CAMP_002 – Non-marketing user blocked via direct New URL', { tag: ['@CAMP', '@ui'] }, async ({ campaignPage }) => {
    const d = campaigns.TC_CAMP_002;

    await test.step('1. Open /lightning/o/Campaign/new directly', async () => campaignPage.gotoNew());
    await test.step('Verify: privilege error; no form shown', async () => {
      await expect(campaignPage.newDialog).toContainText(d.error);
      await expect(campaignPage.newDialogFields).toHaveCount(0);
      await expect(campaignPage.newDialogSave).toHaveCount(0);
    });
  });
});
