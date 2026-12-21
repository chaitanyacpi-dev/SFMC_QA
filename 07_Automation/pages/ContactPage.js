const { BasePage } = require('./BasePage');
const { heal, fallbacksFor } = require('../utils/healing');

/** Contacts: list view, New Contact form and record page. */
class ContactPage extends BasePage {
  constructor(page) {
    super(page);
    this.newButton = heal(
      'button "New"',
      page.getByRole('button', { name: 'New', exact: true }).filter({ visible: true }).first(),
      ...fallbacksFor.button(page, 'New', 'NewContact'),
    );
    this.lastName = heal('field "Last Name"', this.modal.getByRole('textbox', { name: 'Last Name' }), ...fallbacksFor.field(page, this.modal, 'Last Name', 'lastName'));
  }

  async gotoList() {
    await this.open('/lightning/o/Contact/list');
  }

  async clickNew() {
    await this.newButton.click();
    await this.lastName.waitFor({ state: 'visible' });
  }

  async fillLastName(name) {
    await this.lastName.fill(name);
  }

  async pickAccount(accountName) {
    await this.pickLookup('Account Name', accountName);
  }

  async waitForRecordPage() {
    await this.page.waitForURL(/\/lightning\/r\/(Contact\/)?003\w+\/view/);
    await this.waitForSpinners();
  }

  /** UI-create a contact (list > New > Save) and return its record Id. Used as test set-up. */
  async createContact({ lastName, accountName }) {
    await this.gotoList();
    await this.clickNew();
    await this.fillLastName(lastName);
    if (accountName) await this.pickAccount(accountName);
    await this.clickSave();
    await this.waitForRecordPage();
    return this.recordIdFromUrl();
  }

  async openRecord(id) {
    await this.open(`/lightning/r/Contact/${id}/view`);
  }

  /** The Account Name link shown on the Contact record page. */
  async accountNameLink(accountName) {
    return this.recordFieldLink('Account Name', { name: accountName });
  }
}

module.exports = { ContactPage };
