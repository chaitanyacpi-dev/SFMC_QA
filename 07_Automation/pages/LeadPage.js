const { expect } = require('@playwright/test');
const { BasePage } = require('./BasePage');
const { heal, findNow, fallbacksFor, exactText } = require('../utils/healing');

/** Leads: list view, New Lead form, Lead record page and the Convert dialog. */
class LeadPage extends BasePage {
  constructor(page) {
    super(page);
    // list view
    this.newButton = heal(
      'button "New"',
      page.getByRole('button', { name: 'New', exact: true }).filter({ visible: true }).first(),
      ...fallbacksFor.button(page, 'New'),
    );
    // new form (modal)
    this.lastName = heal('field "Last Name"', this.modal.getByRole('textbox', { name: 'Last Name' }), ...fallbacksFor.field(page, this.modal, 'Last Name', 'lastName'));
    this.company = heal('field "Company"', this.modal.getByRole('textbox', { name: 'Company' }), ...fallbacksFor.field(page, this.modal, 'Company', 'Company'));
    // CSS on purpose: while the aria-modal "We hit a snag." popover is open the form is hidden from the a11y tree.
    this.lastNameInput = page.locator('input[name="lastName"]').filter({ visible: true }).first();
    this.leadStatus = this.modal.getByRole('combobox', { name: 'Lead Status' });
    this.fieldErrors = this.modal.locator('.slds-has-error .slds-form-element__help, .slds-form-element__help').filter({ hasText: /\S/ });
    // record page
    this.convertButton = heal(
      'button "Convert"',
      page.getByRole('button', { name: 'Convert', exact: true }).filter({ visible: true }).first(),
      ...fallbacksFor.button(page, 'Convert'),
    );
  }

  async gotoList() {
    await this.open('/lightning/o/Lead/list');
  }

  async clickNew() {
    await this.newButton.click();
    await this.lastName.waitFor({ state: 'visible' });
  }

  async fillNewLead({ lastName, company }) {
    if (lastName !== undefined) await this.lastName.fill(lastName);
    if (company !== undefined) await this.company.fill(company);
  }

  async openRecord(id) {
    await this.open(`/lightning/r/Lead/${id}/view`);
  }

  /** UI-create a lead (list > New > Save) and return its record Id. Used as test set-up. */
  async createLead({ lastName, company }) {
    await this.gotoList();
    await this.clickNew();
    await this.fillNewLead({ lastName, company });
    await this.clickSave();
    await this.page.waitForURL(/\/lightning\/r\/(Lead\/)?00Q\w+\/view/);
    await this.waitForSpinners();
    return this.recordIdFromUrl();
  }

  /** Edit one field with its pencil on the Details tab (no Edit form). */
  async startInlineEdit(label) {
    await this.showDetails();
    await heal(
      `pencil "Edit ${label}"`,
      this.page.getByRole('button', { name: `Edit ${label}`, exact: true }).filter({ visible: true }).first(),
      this.recordField(label).locator('button.inline-edit-trigger'),
    ).click();
    return heal(
      `inline field "${label}"`,
      this.recordField(label).getByRole('textbox', { name: label, exact: true }),
      this.recordField(label).locator('input, textarea'),
    );
  }

  async saveInlineEdit() {
    const save = heal(
      'inline edit button "Save"',
      this.page.getByRole('button', { name: 'Save', exact: true }).filter({ visible: true }).first(),
      ...fallbacksFor.button(this.page, 'Save', 'SaveEdit'),
    );
    await save.click();
    await save.waitFor({ state: 'hidden' });
    await this.waitForSpinners();
  }

  // ---- list view ----

  /** Choose a list view in the list view selector. */
  async selectListView(name) {
    await heal(
      'list view selector',
      this.page.getByRole('button', { name: /Select a List View/i }).filter({ visible: true }).first(),
      this.page.locator('button[title^="Select a List View"]'),
    ).click();
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const nameOrPinned = new RegExp(`^\\s*${escaped}(\\s*\\(Pinned list\\))?\\s*$`);
    await heal(
      `list view "${name}"`,
      this.page.getByRole('option', { name: new RegExp(`^${escaped}(\\s*\\(Pinned list\\))?$`) }).filter({ visible: true }).first(),
      this.page.locator('lightning-base-combobox-item, [role="option"]').filter({ hasText: nameOrPinned }),
    ).click();
    await this.waitForSpinners();
  }

  listTitle() {
    return this.page.locator('h1').filter({ hasText: 'Leads' }).filter({ visible: true }).last();
  }

  async selectRow(name) {
    await this.listRow(name).locator('.slds-checkbox_faux').click();
    await expect(this.listRow(name).getByRole('checkbox')).toBeChecked();
  }

  async clickChangeStatus() {
    await heal(
      'button "Change Status"',
      this.page.getByRole('button', { name: 'Change Status', exact: true }).filter({ visible: true }).first(),
      ...fallbacksFor.button(this.page, 'Change Status'),
    ).click();
  }

  /** The mass "Change Status" dialog. */
  changeStatusDialog() {
    return this.page.locator('[role="dialog"]').filter({ has: this.page.getByRole('heading', { name: 'Change Status' }) }).filter({ visible: true }).first();
  }

  async changeStatusTo(status) {
    const dialog = this.changeStatusDialog();
    await dialog.getByRole('combobox').click();
    await this.page.locator('.select-options').filter({ visible: true }).getByText(status, { exact: true }).first().click();
    await expect(dialog.getByRole('combobox')).toHaveText(status);
    await heal(
      'Change Status dialog button "Save"',
      dialog.getByRole('button', { name: 'Save', exact: true }),
      ...fallbacksFor.plainButton(dialog, 'Save'),
    ).click();
    await dialog.waitFor({ state: 'hidden' });
    await this.waitForSpinners();
  }

  // ---- convert ----

  async clickConvert() {
    const button = await findNow(this.convertButton);
    if (button) await button.click();
    else await this.recordAction('Convert');
    await this.convertDialog().root.waitFor({ state: 'visible' });
  }

  convertDialog() {
    return new LeadConvertDialog(this.page);
  }
}

class LeadConvertDialog {
  constructor(page) {
    this.page = page;
    this.root = page.locator('section[role="dialog"], div[role="dialog"]').filter({ hasText: 'Convert Lead' }).filter({ visible: true }).first();
    this.convertedStatus = heal(
      'picklist "Converted Status"',
      this.root.getByRole('combobox', { name: /Converted Status/ }),
      ...fallbacksFor.combobox(page, this.root, 'Converted Status'),
    );
    this.convertButton = heal(
      'Convert dialog button "Convert"',
      this.root.getByRole('button', { name: 'Convert', exact: true }),
      ...fallbacksFor.plainButton(this.root, 'Convert'),
    );
    this.success = page.locator('section[role="dialog"], div[role="dialog"]').filter({ hasText: 'Your lead has been converted' }).filter({ visible: true }).first();
  }

  /**
   * The "Create New" radio of a section (Account, Contact, Opportunity). The Aura convert dialog names
   * each radio "<Section><globalId>" and puts Create New in .createPanel (Choose Existing in .matchPanel).
   */
  createNewRadio(section) {
    return this.root.locator(`.createPanel input[type="radio"][name^="${section}"]`).first();
  }

  /** Tick "Don't create an opportunity upon conversion". */
  async skipOpportunity() {
    const label = this.root.locator('label').filter({ hasText: "Don't create an opportunity upon conversion" });
    await label.locator('.slds-checkbox_faux').click();
    await expect(this.root.getByRole('checkbox', { name: /Don't create an opportunity/ })).toBeChecked();
  }

  /** Account section: Choose Existing, then pick the account with this exact name. */
  async chooseExistingAccount(name) {
    const panel = this.root.locator('.matchPanel').first();
    await panel.getByText('Choose Existing Account', { exact: true }).click();
    await expect(panel.locator('input[type="radio"]').first()).toBeChecked();
    const box = panel.getByPlaceholder('Search for matching accounts');
    const option = panel.getByRole('option').filter({ hasText: name }).filter({ hasNotText: 'Search for matching accounts' }).first();
    // A new account needs a moment before the lookup finds it.
    await expect(async () => {
      await box.fill('');
      await box.pressSequentially(name, { delay: 20 });
      await option.click({ timeout: 5_000 });
    }).toPass({ timeout: 60_000 });
  }

  async convertedStatusValue() {
    const box = this.convertedStatus;
    const v = await box.getAttribute('data-value').catch(() => null);
    return (v || (await box.innerText()) || (await box.inputValue().catch(() => ''))).trim();
  }

  async setConvertedStatus(value) {
    await this.convertedStatus.click();
    await heal(
      `picklist value "${value}"`,
      this.page.getByRole('option', { name: value, exact: true }).filter({ visible: true }).first(),
      ...fallbacksFor.option(this.page, value),
    ).click();
  }

  async submit() {
    await this.convertButton.click();
    await this.success.waitFor({ state: 'visible', timeout: 60_000 });
  }

  /** Account/Contact/Opportunity links in the success dialog: { account: {name, id}, ... } keyed by Id prefix. */
  async convertedRecordLinks() {
    const read = async () => {
      const links = await this.success.locator('a[href]').evaluateAll((as) =>
        as.map((a) => ({ name: (a.textContent || '').trim(), href: a.getAttribute('href') || '' })));
      const out = {};
      const kinds = { '001': 'account', '003': 'contact', '006': 'opportunity' };
      for (const l of links) {
        const m = l.href.match(/\b(00[136]\w{12,15})\b/);
        if (m && l.name && !out[kinds[m[1].slice(0, 3)]]) out[kinds[m[1].slice(0, 3)]] = { name: l.name, id: m[1] };
      }
      return out;
    };
    // The three record cards render a moment after the heading.
    let out = {};
    for (let i = 0; i < 30; i++) {
      out = await read();
      if (out.account && out.contact && out.opportunity) break;
      await this.page.waitForTimeout(500);
    }
    return out;
  }

  /** Link to a converted record in the success dialog, by record name. */
  convertedLink(name) {
    return this.success.getByRole('link', { name, exact: true }).first();
  }
}

module.exports = { LeadPage, LeadConvertDialog };
