const { BasePage } = require('./BasePage');
const { heal, fallbacksFor } = require('../utils/healing');

/**
 * Accounts. Accounts is not in the "Marketing CRM Classic" nav bar, so the list is opened by URL
 * (/lightning/o/Account/list) - same as the manual smoke run.
 */
class AccountPage extends BasePage {
  constructor(page) {
    super(page);
    this.newButton = heal(
      'button "New"',
      page.getByRole('button', { name: 'New', exact: true }).filter({ visible: true }).first(),
      ...fallbacksFor.button(page, 'New'),
    );
    this.accountName = heal('field "Account Name"', this.modal.getByRole('textbox', { name: 'Account Name' }), ...fallbacksFor.field(page, this.modal, 'Account Name', 'Name'));
    this.relatedTab = heal(
      'tab "Related"',
      page.getByRole('tab', { name: 'Related', exact: true }).filter({ visible: true }).first(),
      ...fallbacksFor.tab(page, 'Related'),
    );
  }

  async gotoList() {
    await this.open('/lightning/o/Account/list');
  }

  async clickNew() {
    await this.newButton.click();
    await this.accountName.waitFor({ state: 'visible' });
  }

  async fillAccountName(name) {
    await this.accountName.fill(name);
  }

  async waitForRecordPage() {
    await this.page.waitForURL(/\/lightning\/r\/(Account\/)?001\w+\/view/);
    await this.waitForSpinners();
  }

  /** UI-create an account (list > New > Save) and return its record Id. Used as test set-up. */
  async createAccount(name) {
    await this.gotoList();
    await this.clickNew();
    await this.fillAccountName(name);
    await this.clickSave();
    await this.waitForRecordPage();
    return this.recordIdFromUrl();
  }

  async openRecord(id) {
    await this.open(`/lightning/r/Account/${id}/view`);
  }

  async openRelatedTab() {
    await this.relatedTab.click();
    await this.waitForSpinners();
  }

  async openHierarchy() {
    await this.recordAction('View Account Hierarchy');
    await this.hierarchyRows.first().waitFor({ state: 'visible' });
  }

  get hierarchyRows() {
    return this.page.locator('tr[aria-level]').filter({ visible: true });
  }

  /** The Contacts related list card on the Account record page. */
  contactsRelatedList() {
    return this.page
      .locator('lst-related-list-single-container, article.forceRelatedListCardDesktop, article')
      .filter({ has: this.page.getByRole('heading', { name: /^Contacts/ }) })
      .filter({ visible: true })
      .first();
  }
}

module.exports = { AccountPage };
