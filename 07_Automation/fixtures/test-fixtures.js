const base = require('@playwright/test');
const { LoginPage } = require('../pages/LoginPage');
const { HomePage } = require('../pages/HomePage');
const { LeadPage } = require('../pages/LeadPage');
const { AccountPage } = require('../pages/AccountPage');
const { ContactPage } = require('../pages/ContactPage');
const { OpportunityPage } = require('../pages/OpportunityPage');
const { CampaignPage } = require('../pages/CampaignPage');
const { ReportBuilderPage } = require('../pages/ReportBuilderPage');

const pad = (n) => String(n).padStart(2, '0');

/** ddMMHHmm timestamp (project convention). */
function timestamp(d = new Date()) {
  return `${pad(d.getDate())}${pad(d.getMonth() + 1)}${pad(d.getHours())}${pad(d.getMinutes())}`;
}

/** Random 3-char suffix so two runs in the same minute never clash. */
function randomSuffix() {
  return Math.random().toString(36).slice(2, 5);
}

/** Date as M/D/YYYY (en_US user locale of the org), offset by N days from today. */
function dateFromToday(days, d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
  return `${x.getMonth() + 1}/${x.getDate()}/${x.getFullYear()}`;
}

/**
 * Unique test data. One `ts` per test so related values share it (QA_Lead_<ts>, QA Co <ts>).
 * `ts` = ddMMHHmm + '_' + random suffix.
 */
function makeData() {
  const ts = `${timestamp()}_${randomSuffix()}`;
  return {
    ts,
    /** QA_<Object>_<ddMMHHmm>_<rnd> */
    name: (object) => `QA_${object}_${ts}`,
    /** Fill a test-data template: "{ts}" -> unique timestamp. */
    fill: (template) => template.replace(/\{ts\}/g, ts),
    email: (object) => `qa.${object.toLowerCase()}.${ts}@example.com`,
    dateFromToday,
  };
}

const test = base.test.extend({
  // Salesforce shows a beforeunload prompt when an unsaved form is left: accept it.
  // Other dialogs are left to Playwright's default (dismiss) so nothing is confirmed by accident.
  page: async ({ page }, use) => {
    page.on('dialog', (dialog) => {
      if (dialog.type() === 'beforeunload') dialog.accept().catch(() => {});
      else dialog.dismiss().catch(() => {});
    });
    await use(page);
  },
  data: async ({}, use, testInfo) => {
    const data = makeData();
    testInfo.annotations.push({ type: 'qa-data', description: data.ts }); // listed in the run file, for cleanup
    await use(data);
  },
  loginPage: async ({ page }, use) => use(new LoginPage(page)),
  homePage: async ({ page }, use) => use(new HomePage(page)),
  leadPage: async ({ page }, use) => use(new LeadPage(page)),
  accountPage: async ({ page }, use) => use(new AccountPage(page)),
  contactPage: async ({ page }, use) => use(new ContactPage(page)),
  opportunityPage: async ({ page }, use) => use(new OpportunityPage(page)),
  campaignPage: async ({ page }, use) => use(new CampaignPage(page)),
  reportPage: async ({ page }, use) => use(new ReportBuilderPage(page)),
});

module.exports = { test, expect: base.expect, timestamp, randomSuffix, dateFromToday };
