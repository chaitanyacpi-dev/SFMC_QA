const { expect } = require('@playwright/test');
const { heal, findNow, fallbacksFor, exactText } = require('../utils/healing');

/**
 * Shared Lightning helpers. All locators live in page objects (this class and its subclasses).
 * Elements that tests act on are wrapped in heal() (utils/healing.js): primary locator first, then the fallbacks.
 */
class BasePage {
  /** @param {import('@playwright/test').Page} page */
  constructor(page) {
    this.page = page;
    this.spinners = page.locator('lightning-spinner, .slds-spinner_container, .forceListViewManagerSpinner').filter({ visible: true });
    this.toast = page.locator('.forceToastMessage, .slds-notify_toast').filter({ visible: true }).first();
    // The record create/edit modal (the one with a Save button; the "We hit a snag." popover is also a dialog).
    // CSS/text filter on purpose: while that aria-modal popover is open the form is hidden from the a11y tree.
    this.modal = page
      .locator('section[role="dialog"], div[role="dialog"].slds-modal')
      .filter({ visible: true })
      .filter({ has: page.locator('button').filter({ hasText: /^\s*Save\s*$/ }) })
      .first();
    // "We hit a snag." popover at the top of the form, listing the fields in error.
    this.errorSummaryHeading = page.getByRole('heading', { name: 'We hit a snag.' }).filter({ visible: true }).first();
    this.errorSummary = page.locator('records-record-edit-error, force-record-edit-error').filter({ visible: true }).first();
    this.moreActions = heal(
      'button "Show more actions"',
      page.getByRole('button', { name: 'Show more actions' }).filter({ visible: true }).first(),
      page.locator('records-highlights2 lightning-button-menu button'),
    );
  }

  /** Navigate to a path relative to the Lightning base URL and wait for Lightning to settle. */
  async open(path) {
    await this.page.goto(path, { waitUntil: 'domcontentloaded' });
    await this.waitForLightning();
  }

  /** Wait until no Lightning spinner is visible (spinners may flash several times). */
  async waitForSpinners(timeout = 30_000) {
    await this.page.waitForTimeout(300);
    await expect(this.spinners).toHaveCount(0, { timeout }).catch(() => {});
  }

  async waitForLightning() {
    await this.page.locator('one-appnav, .appName').first().waitFor({ state: 'visible', timeout: 45_000 });
    await this.waitForSpinners();
  }

  /** Reset between TCs: Escape to close any modal/popover and go Home. Never clears cookies. */
  async resetToHome() {
    await this.page.keyboard.press('Escape').catch(() => {});
    await this.open('/lightning/page/home');
  }

  async pressEscape() {
    await this.page.keyboard.press('Escape');
  }

  /** The visible success/error toast. */
  toastMessage() {
    return this.toast;
  }

  /** Id of the logged-in user, read from the Aura framework (no UI, no credentials). */
  async currentUserId() {
    return this.page.evaluate(() => /** @type {any} */ (window).$A.get('$SObjectType.CurrentUser.Id'));
  }

  /** Record Id from the current record-page URL (/lightning/r/<Object>/<Id>/view or /lightning/r/<Id>/view). */
  recordIdFromUrl() {
    const m = this.page.url().match(/\/lightning\/r\/(?:\w+\/)?(\w{15,18})\/view/);
    return m ? m[1] : null;
  }

  // ---- record page (shared by all objects) ----

  /** Open the record page's "Details" tab when the layout has one (Lead/Account/... default to Activity/Related). */
  async showDetails() {
    const details = heal(
      'tab "Details"',
      this.page.getByRole('tab', { name: 'Details', exact: true }).filter({ visible: true }).first(),
      ...fallbacksFor.tab(this.page, 'Details'),
    );
    await this.page.locator('records-record-layout-item, [role="tab"]').filter({ visible: true }).first().waitFor({ state: 'visible' });
    const tab = await findNow(details);
    if (tab && (await tab.getAttribute('aria-selected')) !== 'true') await tab.click();
    await this.waitForSpinners();
  }

  /** A field on the visible record detail layout, located by its label (call showDetails() first). */
  recordField(label) {
    return this.page
      .locator(`records-record-layout-item[field-label="${label}"]`)
      .filter({ visible: true })
      .first();
  }

  /** Value text of a record field on the Details tab (label stripped). */
  async recordFieldValue(label) {
    await this.showDetails();
    const item = this.recordField(label);
    await item.waitFor({ state: 'visible' });
    const value = item.locator('.test-id__field-value, .slds-form-element__control').first();
    // Strip the inline-edit / owner action buttons' text ("Edit <label>", "Preview", "Change Owner").
    return (await value.innerText())
      .replace(/\s+/g, ' ')
      .replace(new RegExp(`\\s*Edit ${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`), '')
      .replace(/\s*(Preview|Change Owner)\s*/g, ' ')
      .trim();
  }

  /** Check fields on the Details tab; after a save they can show the old value for a moment. */
  async expectFields(expected) {
    for (const [label, value] of Object.entries(expected)) {
      await expect(async () => expect(await this.recordFieldValue(label), label).toBe(value)).toPass({ timeout: 15_000 });
    }
  }

  /** Link inside a record field (e.g. Owner -> /lightning/r/User/<id>/view, Account Name -> account). */
  async recordFieldLink(label, { name, hrefContains } = {}) {
    await this.showDetails();
    const field = this.recordField(label);
    if (hrefContains) return field.locator(`a[href*="${hrefContains}"]`).first();
    return field.getByRole('link', { name, exact: true }).first();
  }

  /** Record page title (the record name in the highlights panel). */
  recordTitle() {
    return this.page.locator('records-highlights2 h1, h1 .uiOutputText, h1 lightning-formatted-text').filter({ visible: true }).first();
  }

  /** Current step of the Path component. */
  pathCurrentStep() {
    return this.page.locator('.slds-path__item.slds-is-current, .slds-path__item.slds-is-active').filter({ visible: true }).first();
  }

  // ---- record create modal (shared) ----

  saveButton() {
    return heal(
      'button "Save"',
      this.modal.getByRole('button', { name: 'Save', exact: true }),
      ...fallbacksFor.button(this.modal, 'Save', 'SaveEdit'),
    );
  }

  async clickSave() {
    await this.saveButton().click();
  }

  /** Picklist or lookup box in the create/edit form, by label. */
  combobox(label) {
    return heal(
      `picklist/lookup "${label}"`,
      this.modal.getByRole('combobox', { name: label }),
      ...fallbacksFor.combobox(this.page, this.modal, label),
    );
  }

  /** Fill a lookup (e.g. Account Name) and pick the exact matching record option. */
  async pickLookup(label, value) {
    const box = this.combobox(label);
    await box.click();
    await box.pressSequentially(value, { delay: 40 });
    const option = heal(
      'lookup result',
      this.page
        .getByRole('option')
        .filter({ hasText: value })
        .filter({ hasNotText: /Show more results|Show All Results/ })
        .filter({ visible: true })
        .first(),
      this.page.locator('lightning-base-combobox-item').filter({ has: this.page.getByTitle(value, { exact: true }) }),
    );
    await option.click();
  }

  /** Select a value in a Lightning picklist (combobox button) inside the modal. */
  async pickPicklist(label, value) {
    const box = this.combobox(label);
    const option = heal(
      `picklist value "${value}"`,
      this.page.getByRole('option', { name: value, exact: true }).filter({ visible: true }).first(),
      ...fallbacksFor.option(this.page, value),
    );
    // While the form is still loading, a click can focus the picklist without opening it.
    await expect(async () => {
      if (!(await option.isVisible())) await box.click({ timeout: 5_000 });
      await option.click({ timeout: 3_000 });
    }).toPass({ timeout: 30_000 });
  }

  /** All values of a picklist in the modal, in order. Leaves the picklist closed. */
  async picklistValues(label) {
    const box = this.combobox(label);
    await box.click();
    const options = this.page.getByRole('option').filter({ visible: true });
    await options.first().waitFor({ state: 'visible' });
    const values = (await options.allInnerTexts()).map((t) => t.trim());
    await box.click();
    await expect(options).toHaveCount(0);
    return values;
  }

  /** Text or number box in the create/edit form, by label (number fields have the role spinbutton). */
  field(label) {
    return heal(
      `field "${label}"`,
      this.modal.getByRole('textbox', { name: label, exact: true })
        .or(this.modal.getByRole('spinbutton', { name: label, exact: true })),
      ...fallbacksFor.field(this.page, this.modal, label),
    );
  }

  /**
   * Close the "Similar Records Exist" alert whenever it covers the form; it can come back after each field.
   * Not for tests that check this alert.
   */
  async dismissDuplicateAlerts() {
    const alert = this.page.getByRole('dialog', { name: 'Similar Records Exist' });
    await this.page.addLocatorHandler(alert, async () => {
      // It may already be fading out: then there is nothing left to click.
      await alert.getByRole('button', { name: 'Close error dialog' }).click({ timeout: 2_000 }).catch(() => {});
    }, { noWaitAfter: true });
  }

  /**
   * Choose Country and State/Province. They are searchable picklists: typed text is not stored.
   * `prefix`: '' on a Lead, 'Billing ' or 'Shipping ' on an Account.
   */
  async pickCountryAndState(country, state, prefix = '') {
    for (const [label, value] of [['Country', country], ['State/Province', state]]) {
      await this.pickPicklist(`${prefix}${label}`, value);
      await expect(this.modal.getByRole('combobox', { name: `${prefix}${label}` })).toHaveValue(value);
    }
  }

  /** Error message shown under a field in the create/edit form. */
  fieldError(label) {
    return this.modal
      .locator('.slds-form-element')
      .filter({ has: this.page.getByText(label, { exact: true }) })
      .locator('.slds-form-element__help')
      .filter({ hasText: /\S/ })
      .first();
  }

  /** Leaves an unsaved form: the beforeunload prompt is accepted by the fixture's dialog handler. */
  async abandonForm() {
    await this.pressEscape(); // closes the error popover
    await this.pressEscape(); // closes the form
    await this.resetToHome();
  }

  async cancelForm() {
    await heal(
      'button "Cancel"',
      this.modal.getByRole('button', { name: 'Cancel', exact: true }),
      ...fallbacksFor.button(this.modal, 'Cancel', 'CancelEdit'),
    ).click();
    await this.modal.waitFor({ state: 'hidden' });
  }

  // ---- record page actions ----

  /** Choose an action (Edit, Delete, ...) from "Show more actions" on the record page. */
  async recordAction(name) {
    const item = this.page.getByRole('menuitem', { name, exact: true }).filter({ visible: true }).first();
    // Delete never heals: the wrong menu item or button would do damage.
    if (name !== 'Delete') heal(`menu item "${name}"`, item, this.page.locator('[role="menuitem"]').filter({ hasText: exactText(name) }));
    await this.moreActions.click();
    await item.click();
  }

  async clickEdit() {
    await this.recordAction('Edit');
    await this.modal.waitFor({ state: 'visible' });
    await this.waitForSpinners();
  }

  /** Delete from the record page, including the confirmation dialog. */
  async deleteRecord(confirmation) {
    await this.recordAction('Delete');
    const dialog = this.page.locator('[role="dialog"]').filter({ visible: true }).filter({ has: this.page.getByRole('button', { name: 'Delete', exact: true }) }).first();
    if (confirmation) await expect(dialog).toContainText(confirmation);
    await dialog.getByRole('button', { name: 'Delete', exact: true }).click();
  }

  /** Number in a related list's heading, e.g. "Contacts (1)" (the count loads after the heading). */
  relatedList(title) {
    return this.page.locator('article.slds-card').filter({ hasText: new RegExp(`^\\s*${title}\\s*\\(\\d+\\)`) }).filter({ visible: true }).first();
  }

  // ---- list views (shared by all objects) ----

  get listRows() {
    return this.page.locator('table tbody tr').filter({ visible: true });
  }

  /** "12 items - Sorted by ..." text of the open list view. */
  get listStatus() {
    return this.page.locator('.countSortedByFilteredBy, force-list-view-manager-status-info').filter({ visible: true }).first();
  }

  listRow(name) {
    return this.listRows.filter({ has: this.page.getByRole('link', { name, exact: true }) });
  }

  async openListView(object, filterName) {
    await this.open(`/lightning/o/${object}/list?filterName=${filterName}`);
    await expect(this.listStatus).toContainText(/\bitems?\b/);
  }

  /** Type in "Search this list..." and wait until exactly `count` rows are listed (new records need a moment). */
  async searchList(text, count) {
    const box = heal(
      'box "Search this list..."',
      this.page.getByPlaceholder('Search this list...').filter({ visible: true }).first(),
      this.page.locator('input[type="search"][name$="-search-input"]'),
    );
    await expect(async () => {
      await box.fill(text);
      await box.press('Enter');
      await this.waitForSpinners();
      await expect(this.listRows).toHaveCount(count, { timeout: 5_000 });
      await expect(this.listStatus).toContainText(new RegExp(`^${count} items?\\b`), { timeout: 5_000 });
    }).toPass({ timeout: 60_000 });
  }
}

module.exports = { BasePage };
