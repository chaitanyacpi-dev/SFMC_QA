const { test, expect } = require('../../fixtures/test-fixtures');
const records = require('../../test-data/records.json');
const opportunities = require('../../test-data/opportunities.json');

test.describe('Opportunities', () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.goto();
  });

  test('TC_OPP_001 – Create Opportunity with required fields', { tag: ['@OPP', '@ui', '@smoke'] }, async ({ homePage, accountPage, opportunityPage, data }) => {
    const o = records.opportunity;
    const accountName = data.name(records.account.object);
    const name = data.name(o.object);
    const closeDate = data.dateFromToday(o.closeDateDaysFromToday);

    await test.step(`Pre-condition: Account exists (create ${accountName})`, async () => {
      await accountPage.createAccount(accountName);
      await homePage.goto();
    });
    await test.step('1. Opportunities > New', async () => {
      await homePage.openTab('Opportunities');
      await opportunityPage.clickNew();
    });
    await test.step(`2. Enter Opportunity Name, Close Date (${closeDate}), Stage (${o.stage}); pick Account Name`, async () => {
      await opportunityPage.fillRequired({ name, closeDate, stage: o.stage });
      await opportunityPage.pickAccount(accountName);
    });
    await test.step('3. Save', async () => {
      await opportunityPage.clickSave();
    });
    await test.step(`Verify: Opportunity created; Probability auto-set (${o.stage} = ${o.expectedProbability}); Path shows ${o.stage}`, async () => {
      await expect(opportunityPage.toastMessage()).toContainText(o.toastTemplate.replace('{name}', name));
      await opportunityPage.waitForRecordPage();
      expect(await opportunityPage.recordFieldValue('Probability (%)')).toBe(o.expectedProbability);
      await expect(opportunityPage.pathCurrentStep()).toContainText(o.stage);
      expect(await opportunityPage.recordFieldValue('Close Date')).toBe(closeDate);
    });
  });

  test('TC_OPP_002 – Save Opportunity with required fields blank', { tag: ['@OPP', '@ui'] }, async ({ page, homePage, opportunityPage }) => {
    const d = opportunities.TC_OPP_002;

    await test.step('1. Opportunities > New', async () => {
      await homePage.openTab('Opportunities');
      await opportunityPage.clickNew();
    });
    await test.step('2. Leave Name, Close Date and Stage blank', async () => {
      await expect(opportunityPage.name).toHaveValue('');
      await expect(opportunityPage.closeDate).toHaveValue('');
      await expect(opportunityPage.combobox('Stage')).toHaveText('--None--');
    });
    await test.step('3. Save', async () => opportunityPage.clickSave());
    await test.step('Verify: save blocked; required errors on Opportunity Name, Close Date and Stage', async () => {
      for (const [label, error] of Object.entries(d.fieldErrors)) {
        await expect(opportunityPage.fieldError(label)).toContainText(error);
        await expect(opportunityPage.errorSummary).toContainText(label);
      }
      await expect(opportunityPage.modal).toBeVisible();
      await expect(page).toHaveURL(/\/lightning\/o\/Opportunity\//);
    });
    await test.step('Clean-up: abandon the unsaved form', async () => opportunityPage.abandonForm());
  });

  test('TC_OPP_003 – Verify Stage picklist values', { tag: ['@OPP', '@ui'] }, async ({ homePage, opportunityPage }) => {
    await test.step('1. Opportunities > New', async () => {
      await homePage.openTab('Opportunities');
      await opportunityPage.clickNew();
    });
    await test.step('2. Open Stage picklist: the 10 stages, in order', async () => {
      expect(await opportunityPage.picklistValues('Stage')).toEqual(['--None--', ...opportunities.TC_OPP_003.stages]);
    });
    await test.step('Clean-up: cancel the form', async () => opportunityPage.cancelForm());
  });

  test('TC_OPP_004 – Probability changes with Stage', { tag: ['@OPP', '@ui'] }, async ({ opportunityPage, data }) => {
    const d = opportunities.TC_OPP_004;
    const last = d.steps[d.steps.length - 1];

    await test.step(`1. Setup: create the Opportunity (${opportunities.initialStage})`, async () => {
      await opportunityPage.createOpportunity({ name: data.name(d.object), closeDate: data.dateFromToday(0), stage: opportunities.initialStage });
    });
    await test.step('2. Edit', async () => opportunityPage.clickEdit());
    for (const { stage, probability } of d.steps) {
      await test.step(`3. Change Stage to ${stage}: Probability ${probability}`, async () => {
        await opportunityPage.pickPicklist('Stage', stage);
        await expect(opportunityPage.field('Probability (%)')).toHaveValue(probability);
      });
    }
    await test.step(`4. Save: ${last.stage}, ${last.probability}`, async () => {
      await opportunityPage.clickSave();
      await opportunityPage.modal.waitFor({ state: 'hidden' });
      await opportunityPage.expectFields({ Stage: last.stage, 'Probability (%)': last.probability });
    });
  });

  test('TC_OPP_005 – Move stage using the Path', { tag: ['@OPP', '@ui'] }, async ({ opportunityPage, data }) => {
    const d = opportunities.TC_OPP_005;

    await test.step(`1-2. Setup: create the Opportunity (${opportunities.initialStage}); its record page opens`, async () => {
      await opportunityPage.createOpportunity({ name: data.name(d.object), closeDate: data.dateFromToday(0), stage: opportunities.initialStage });
      await expect(opportunityPage.pathCurrentStep()).toContainText(opportunities.initialStage);
    });
    await test.step(`3. Click '${d.stage}' on the Path`, async () => opportunityPage.clickPathStep(d.stage));
    await test.step("4. Click 'Mark as Current Stage'", async () => opportunityPage.clickPathButton('Mark as Current Stage'));
    await test.step(`Verify: toast; Stage ${d.stage}; Path shows ${opportunities.initialStage} as completed`, async () => {
      await expect(opportunityPage.toastMessage()).toContainText(opportunities.stageChangedToast);
      await expect(opportunityPage.pathStep(opportunities.initialStage)).toHaveClass(/\bslds-is-complete\b/);
      await expect(opportunityPage.pathStep(d.stage)).toHaveClass(/\bslds-is-current\b/);
      await opportunityPage.expectFields({ Stage: d.stage });
    });
  });

  // Step 1 of the manual TC (the chart baseline) is needed by TC_OPP_010 only, which does it itself.
  test('TC_OPP_006 – Close an Opportunity as Won', { tag: ['@OPP', '@ui'] }, async ({ opportunityPage, data }) => {
    const d = opportunities.TC_OPP_006;
    const closeDate = data.dateFromToday(0);

    await test.step(`2. Setup: create the Opportunity (Amount ${d.amount}, Close Date ${closeDate})`, async () => {
      await opportunityPage.createOpportunity({ name: data.name(d.object), closeDate, stage: opportunities.initialStage, amount: d.amount });
    });
    await test.step(`3-4. Path: Closed > Select Closed Stage > ${d.closedStage} > Save`, async () => opportunityPage.closeOnPath(d.closedStage));
    await test.step(`Verify: ${d.closedStage}, ${d.probability}, ${d.amountShown}, Close Date unchanged, shown as closed`, async () => {
      await opportunityPage.expectFields({ Stage: d.closedStage, 'Probability (%)': d.probability, Amount: d.amountShown, 'Close Date': closeDate });
      await expect(opportunityPage.pathStep(d.closedStage)).toHaveClass(/\bslds-is-won\b/);
    });
  });

  test('TC_OPP_007 – Close an Opportunity as Lost', { tag: ['@OPP', '@ui'] }, async ({ opportunityPage, data }) => {
    const d = opportunities.TC_OPP_007;

    await test.step('1. Setup: create the Opportunity', async () => {
      await opportunityPage.createOpportunity({ name: data.name(d.object), closeDate: data.dateFromToday(0), stage: opportunities.initialStage });
    });
    await test.step(`2. Path: Closed > Select Closed Stage > ${d.closedStage} > Save`, async () => opportunityPage.closeOnPath(d.closedStage));
    await test.step(`Verify: ${d.closedStage}, ${d.probability}`, async () => {
      await opportunityPage.expectFields({ Stage: d.closedStage, 'Probability (%)': d.probability });
    });
  });

  // "Shows overdue Close Date" is checked as in the manual run: the past date is shown. Salesforce does not mark it as overdue.
  test('TC_OPP_009 – Close Date in the past', { tag: ['@OPP', '@ui'] }, async ({ homePage, opportunityPage, data }) => {
    const d = opportunities.TC_OPP_009;
    const name = data.name(d.object);
    const closeDate = data.dateFromToday(d.closeDateDaysFromToday);

    await test.step(`1. Create Opportunity with Close Date ${closeDate}`, async () => {
      await homePage.openTab('Opportunities');
      await opportunityPage.clickNew();
      await opportunityPage.fillRequired({ name, closeDate, stage: opportunities.initialStage });
    });
    await test.step('2. Save', async () => opportunityPage.clickSave());
    await test.step('Verify: saved; the record shows the past Close Date', async () => {
      await opportunityPage.waitForRecordPage();
      await expect(opportunityPage.recordTitle()).toContainText(name);
      await opportunityPage.expectFields({ 'Close Date': closeDate });
    });
  });

  // Makes its own Closed Won opportunity instead of depending on TC_OPP_006.
  test('TC_OPP_010 – Closed Won opportunity appears on Home chart', { tag: ['@OPP', '@ui'] }, async ({ homePage, opportunityPage, data }) => {
    const d = opportunities.TC_OPP_010;
    const name = data.name(d.object);
    let baseline;

    await test.step("Pre-condition: note the 'Closed' value after Refresh Chart", async () => {
      await homePage.refreshChart();
      await expect(homePage.performanceAmount('Closed')).toHaveText(/^\$[\d,]+$/);
      baseline = Number((await homePage.performanceAmount('Closed').innerText()).replace(/[$,]/g, ''));
    });
    await test.step(`Pre-condition: an Opportunity of ${d.amount} is ${d.closedStage} today`, async () => {
      await opportunityPage.createOpportunity({ name, closeDate: data.dateFromToday(0), stage: opportunities.initialStage, amount: d.amount });
      await opportunityPage.closeOnPath(d.closedStage);
      await opportunityPage.expectFields({ Stage: d.closedStage });
    });
    await test.step('1-2. Home > Refresh Chart', async () => {
      await homePage.goto();
      await homePage.refreshChart();
    });
    await test.step(`Verify: 'Closed' went up by ${d.amount}`, async () => {
      await expect(homePage.performanceAmount('Closed')).toHaveText(`$${(baseline + d.amount).toLocaleString('en-US')}`);
    });
    // The browser keeps its copy of the Key Deals list for about 30 seconds, also when Home is opened again
    // (measured 2026-12-20; compare OBS-02), so Home is reopened until the list is renewed.
    await test.step('Verify: the Opportunity is in Key Deals', async () => {
      await expect(async () => {
        await homePage.goto();
        await expect(homePage.keyDeal(name)).toBeVisible({ timeout: 5_000 });
      }).toPass({ timeout: 90_000, intervals: [5_000] });
    });
  });
});
