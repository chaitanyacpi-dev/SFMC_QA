const { test, expect } = require('../../fixtures/test-fixtures');
const reports = require('../../test-data/reports.json');

test.describe('Reports & Dashboards', () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.goto();
  });

  test('TC_RPT_001 – Create and run a Leads report', { tag: ['@RPT', '@ui', '@smoke'] }, async ({ homePage, leadPage, reportPage, data }) => {
    const d = reports.TC_RPT_001;
    const leadNames = Array.from({ length: d.leadsToCreate }, (_, i) => `${data.name(d.leadObject)}_${i + 1}`);

    await test.step(`Pre-condition: 2+ Leads exist (create ${leadNames.join(', ')})`, async () => {
      for (const lastName of leadNames) {
        await leadPage.createLead({ lastName, company: data.fill(d.companyTemplate) });
      }
      await homePage.goto();
    });
    await test.step('1. Reports > New Report', async () => {
      await homePage.openTab('Reports');
      await reportPage.clickNewReport();
    });
    await test.step(`2. Select report type '${d.reportType}', Start Report`, async () => {
      await reportPage.selectReportType(d.reportType);
    });
    await test.step(`3. Add columns ${d.columns.join(', ')}`, async () => {
      for (const col of d.columns) await reportPage.addColumnIfMissing(col);
      // The preview does not auto-refresh, so check the Outline > Columns list here; the run result is checked below.
      for (const col of d.columns) await expect(reportPage.outlineColumn(col), `column '${col}' in Outline`).toBeVisible();
    });
    await test.step('4. Click Run', async () => {
      await reportPage.run();
    });
    await test.step('Verify: report runs and lists the test leads with selected columns and a record count', async () => {
      const headers = await reportPage.columnHeaders();
      for (const col of d.columns) expect(headers.some((h) => h.startsWith(col)), `column '${col}' in ${headers.join(' | ')}`).toBe(true);
      for (const lastName of leadNames) await expect(await reportPage.findResultRow(lastName), `lead ${lastName} listed`).toBeVisible();
      expect(await reportPage.totalRecordsCount()).toBeGreaterThanOrEqual(d.minRecords);
    });
  });
});
