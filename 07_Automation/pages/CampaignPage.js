const { BasePage } = require('./BasePage');

/** Campaigns list view and the refused New Campaign page (the test user is NOT a Marketing User). */
class CampaignPage extends BasePage {
  constructor(page) {
    super(page);
    this.listViewPicker = page.getByRole('button', { name: /^Select a List View/ }).filter({ visible: true }).first();
    this.listHeader = page.locator('.forceListViewManagerHeader, lst-list-view-manager-header').filter({ visible: true }).first();
    this.newButton = page.getByRole('button', { name: 'New', exact: true }).filter({ visible: true });
    this.newLink = page.getByRole('link', { name: 'New', exact: true }).filter({ visible: true });
    // /lightning/o/Campaign/new: Salesforce shows this dialog with an error instead of the form.
    this.newDialog = page.locator('[role="dialog"]').filter({ visible: true }).first();
    this.newDialogFields = this.newDialog.locator('input, textarea, select, [role="combobox"]').filter({ visible: true });
    this.newDialogSave = this.newDialog.locator('button').filter({ hasText: /^\s*Save/ }).filter({ visible: true });
  }

  async gotoNew() {
    await this.open('/lightning/o/Campaign/new');
  }

  async waitForListView() {
    await this.page.waitForURL(/\/lightning\/o\/Campaign\/list/);
    await this.listViewPicker.waitFor({ state: 'visible' });
    await this.waitForSpinners();
  }
}

module.exports = { CampaignPage };
