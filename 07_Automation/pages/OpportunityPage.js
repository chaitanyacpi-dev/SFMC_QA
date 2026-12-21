const { BasePage } = require('./BasePage');
const { heal, fallbacksFor } = require('../utils/healing');

/** Opportunities: list view, New Opportunity form and record page (Path, Probability). */
class OpportunityPage extends BasePage {
  constructor(page) {
    super(page);
    this.newButton = heal(
      'button "New"',
      page.getByRole('button', { name: 'New', exact: true }).filter({ visible: true }).first(),
      ...fallbacksFor.button(page, 'New'),
    );
    this.name = heal('field "Opportunity Name"', this.modal.getByRole('textbox', { name: 'Opportunity Name' }), ...fallbacksFor.field(page, this.modal, 'Opportunity Name', 'Name'));
    this.closeDate = heal('field "Close Date"', this.modal.getByRole('textbox', { name: 'Close Date' }), ...fallbacksFor.field(page, this.modal, 'Close Date', 'CloseDate'));
    // "Close This Opportunity" dialog, opened by "Select Closed Stage" on the Path
    this.closeDialog = page.locator('[role="dialog"]').filter({ hasText: 'Close This Opportunity' }).filter({ visible: true }).first();
  }

  async gotoList() {
    await this.open('/lightning/o/Opportunity/list');
  }

  async clickNew() {
    await this.newButton.click();
    await this.name.waitFor({ state: 'visible' });
  }

  async fillRequired({ name, closeDate, stage }) {
    await this.name.fill(name);
    await this.closeDate.fill(closeDate);
    await this.closeDate.press('Tab').catch(() => {});
    await this.pickPicklist('Stage', stage);
  }

  async pickAccount(accountName) {
    await this.pickLookup('Account Name', accountName);
  }

  async waitForRecordPage() {
    await this.page.waitForURL(/\/lightning\/r\/(Opportunity\/)?006\w+\/view/);
    await this.waitForSpinners();
  }

  /** UI-create an opportunity (list > New > Save) and stay on its record page. Used as test set-up. */
  async createOpportunity({ name, closeDate, stage, amount }) {
    await this.gotoList();
    await this.clickNew();
    await this.fillRequired({ name, closeDate, stage });
    if (amount !== undefined) await this.field('Amount').fill(String(amount));
    await this.clickSave();
    await this.waitForRecordPage();
  }

  // ---- Path ----

  /** A step of the Path. Its class says slds-is-complete, -current, -incomplete, -won or -lost. */
  pathStep(stage) {
    return this.page.locator(`li.slds-path__item[data-name="${stage}"]`).filter({ visible: true });
  }

  async clickPathStep(stage) {
    await heal(
      `Path step "${stage}"`,
      this.page.getByRole('listbox', { name: 'Path Options' }).getByRole('option', { name: stage, exact: true }).filter({ visible: true }),
      this.page.locator(`.slds-path a[data-tab-name="${stage}"]`),
    ).click();
  }

  /** The button next to the Path: "Mark as Current Stage", "Select Closed Stage", ... */
  async clickPathButton(name) {
    await heal(
      `Path button "${name}"`,
      this.page.getByRole('button', { name, exact: true }).filter({ visible: true }),
      this.page.locator('.slds-path button.slds-path__mark-complete').filter({ hasText: name }),
    ).click();
  }

  /** Path > Closed > Select Closed Stage > choose > Save. */
  async closeOnPath(closedStage) {
    await this.clickPathStep('Closed');
    await this.clickPathButton('Select Closed Stage');
    await heal(
      'Close This Opportunity dialog picklist "Stage"',
      this.closeDialog.getByRole('combobox', { name: /Stage/ }),
      this.closeDialog.locator('select'),
    ).selectOption(closedStage);
    await heal(
      'Close This Opportunity dialog button "Save"',
      this.closeDialog.getByRole('button', { name: 'Save', exact: true }),
      ...fallbacksFor.button(this.closeDialog, 'Save'),
    ).click();
    await this.closeDialog.waitFor({ state: 'hidden' });
    await this.waitForSpinners();
  }
}

module.exports = { OpportunityPage };
