const { expect } = require('@playwright/test');
const { BasePage } = require('./BasePage');
const { heal, fallbacksFor } = require('../utils/healing');

/**
 * Reports tab > New Report > report type picker > report builder > Run.
 * The report type picker and the builder render inside an iframe. A "Say Hello to Semantic Models"
 * promo modal and an "Ask Einstein" popover may appear and are dismissed.
 */
class ReportBuilderPage extends BasePage {
  constructor(page) {
    super(page);
    this.newReportButton = heal(
      'button "New Report"',
      page.getByRole('button', { name: 'New Report', exact: true }).filter({ visible: true }).first(),
      ...fallbacksFor.button(page, 'New Report'),
    );
    this.frame = page.frameLocator('iframe[title="Report Builder"]').first();
    // NOTE: the report builder iframe content is not exposed reliably to the accessibility tree
    // (getByRole finds nothing there), so this page object uses text/placeholder/CSS locators.
    this.typeSearch = heal('box "Search Report Types"', this.frame.getByPlaceholder(/Search Report Types/i), this.frame.locator('input[type="search"]'));
    this.startReport = heal('button "Start Report"', this.frameButton('Start Report'), this.frame.locator('#start-report-btn'));
    this.addColumn = heal('box "Add column"', this.frame.getByPlaceholder(/Add column/i).first(), this.frame.locator('input.slds-combobox__input[aria-autocomplete="list"]'));
    this.runButton = heal('button "Run"', this.frameButton('Run'), this.frame.locator('#runReport'));
    // Run view header metric: <li><div class="metricsTitle">Total Records</div> ... 16</li>
    this.totalRecords = this.frame.locator('.metrics-widget li').filter({ hasText: 'Total Records' }).filter({ visible: true }).first();
    // The grid is split into several tables (the first holds only the empty corner cell), so take the headers from all of them.
    this.headerCells = this.frame.locator('th[data-column-name]').filter({ visible: true });
  }

  /** A visible button inside the report builder iframe, by exact text. */
  frameButton(text) {
    return this.frame.locator('button').filter({ hasText: new RegExp(`^\\s*${text}\\s*$`) }).filter({ visible: true }).first();
  }

  async gotoReports() {
    await this.open('/lightning/o/Report/home');
  }

  async clickNewReport() {
    await this.newReportButton.click();
    await this.typeSearch.waitFor({ state: 'visible', timeout: 60_000 });
    await this.dismissPopups(3_000);
  }

  /**
   * Close the "Say Hello to Semantic Models" promo modal and the "Ask Einstein" popover if they show up.
   * Uses their Close buttons only ("Don't show this again" is NOT ticked, so user preferences are untouched).
   */
  async dismissPopups(waitMs = 0) {
    const promo = this.frame.locator('section.slds-modal, [role="dialog"]').filter({ hasText: /Semantic Models/i }).filter({ visible: true }).first();
    const einstein = this.frame.locator('section.slds-popover, .slds-popover, [role="dialog"]').filter({ hasText: /Ask Einstein/i }).filter({ visible: true }).first();
    if (waitMs) await promo.or(einstein).first().waitFor({ state: 'visible', timeout: waitMs }).catch(() => {});
    for (const popup of [promo, einstein]) {
      if (await popup.isVisible().catch(() => false)) {
        const close = popup.locator('button').filter({ hasText: /^\s*Close/ }).first();
        if (await close.isVisible().catch(() => false)) await close.click().catch(() => {});
        else await this.page.keyboard.press('Escape');
        await popup.waitFor({ state: 'hidden', timeout: 5_000 }).catch(() => {});
      }
    }
  }

  async selectReportType(name) {
    await this.typeSearch.fill(name);
    await this.dismissPopups();
    // Result grid: the type name is a link in the row header ("Leads"), not the left-hand category ("Leads Report Type Category").
    // CSS on purpose: the results table is not exposed with grid/rowheader roles to the a11y tree.
    await this.frame.locator('td[role="rowheader"] a').filter({ hasText: new RegExp(`^\\s*${name}\\s*$`) }).first().click();
    await this.startReport.click();
    await this.runButton.waitFor({ state: 'visible', timeout: 60_000 });
    await this.page.waitForTimeout(1500);
    await this.dismissPopups();
  }

  /** Column headers in the report preview / result table. */
  async columnHeaders() {
    await this.headerCells.first().waitFor({ state: 'visible' });
    const headers = await this.headerCells.allInnerTexts();
    return headers.map((h) => h.replace(/\s+/g, ' ').replace(/Sort.*$/i, '').trim()).filter(Boolean);
  }

  /** Add a column by name unless it is already a column (Lead Source is a default column). */
  async addColumnIfMissing(name) {
    const headers = await this.columnHeaders();
    if (headers.some((h) => h.startsWith(name))) return false;
    await this.addColumn.click();
    await this.addColumn.fill(name);
    await this.frame.locator('[role="option"]').filter({ hasText: new RegExp(`^\\s*${name}\\s*$`) }).filter({ visible: true }).first().click();
    // The preview does not refresh automatically; the column appears in the Outline "Columns" list.
    await expect(this.outlineColumn(name)).toBeVisible();
    return true;
  }

  /** A column pill in the Outline panel's Columns list. */
  outlineColumn(name) {
    return this.frame.locator('li').filter({ hasText: new RegExp(`^\\s*${name}\\s*$`) }).filter({ visible: true }).first();
  }

  async run() {
    await this.dismissPopups();
    await this.runButton.click();
    await expect(this.totalRecords).toBeVisible({ timeout: 60_000 });
    await this.dismissPopups();
  }

  /** "Total Records" value once it has stopped changing (it can update while rows are still loading). */
  async totalRecordsCount() {
    const read = async () => {
      const text = (await this.totalRecords.innerText()).replace(/,/g, '');
      const m = text.match(/Total Records\s*(\d+)/i) || text.match(/(\d+)/);
      return m ? Number(m[1]) : NaN;
    };
    let prev = await read();
    for (let i = 0; i < 20; i++) {
      await this.page.waitForTimeout(1000);
      const cur = await read();
      if (cur === prev) return cur;
      prev = cur;
    }
    return prev;
  }

  /** A cell of the run report containing the given text (e.g. a lead name). */
  resultCell(text) {
    return this.frame.locator('table').getByText(text, { exact: true }).first();
  }

  /**
   * The run result renders rows lazily as the table scrolls. Scroll down (mouse wheel over the table)
   * until the row with `text` is rendered, then return its cell.
   */
  async findResultRow(text, timeoutMs = 60_000) {
    const cell = this.resultCell(text);
    // Rows are rendered lazily as the result grid scrolls. Wheel-scroll over the grid body (the last table;
    // the first one is the sticky header) until the wanted row is rendered or the timeout is reached.
    const body = this.frame.locator('table').last();
    const end = Date.now() + timeoutMs;
    while (Date.now() < end && !(await cell.count())) {
      const box = await body.boundingBox();
      const vp = this.page.viewportSize() || { width: 1440, height: 900 };
      if (box) {
        const x = Math.min(box.x + 200, vp.width - 10);
        const y = Math.min(Math.max(box.y + 50, 300), vp.height - 50);
        await this.page.mouse.move(x, y);
      }
      await this.page.mouse.wheel(0, 500);
      await this.page.waitForTimeout(500);
    }
    if (await cell.count()) await cell.scrollIntoViewIfNeeded().catch(() => {});
    return cell;
  }
}

module.exports = { ReportBuilderPage };
