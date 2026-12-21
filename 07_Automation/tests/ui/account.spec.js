const { test, expect } = require('../../fixtures/test-fixtures');
const records = require('../../test-data/records.json');
const accounts = require('../../test-data/accounts.json');

test.describe('Accounts', () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.goto();
  });

  test('TC_ACC_001 – Create Account with Account Name only', { tag: ['@ACC', '@ui', '@smoke'] }, async ({ accountPage, data }) => {
    const name = data.name(records.account.object);

    await test.step('Pre-condition: open Accounts (not in the nav bar - list opened by URL)', async () => {
      await accountPage.gotoList();
    });
    await test.step('1. Accounts > New', async () => {
      await accountPage.clickNew();
    });
    await test.step('2. Enter Account Name', async () => {
      await accountPage.fillAccountName(name);
    });
    await test.step('3. Save', async () => {
      await accountPage.clickSave();
    });
    await test.step('Verify: Account created; record page opens; Owner = test user', async () => {
      await expect(accountPage.toastMessage()).toContainText(records.account.toastTemplate.replace('{name}', name));
      await accountPage.waitForRecordPage();
      await expect(accountPage.recordTitle()).toContainText(name);
      const userId = await accountPage.currentUserId();
      await expect(await accountPage.recordFieldLink('Account Owner', { hrefContains: userId.slice(0, 15) })).toBeVisible();
    });
  });

  test('TC_ACC_002 – Create Account with all fields', { tag: ['@ACC', '@ui'] }, async ({ accountPage, data }) => {
    const d = accounts.TC_ACC_002;
    const name = data.name(d.object);

    await test.step('1. Accounts > New', async () => {
      await accountPage.gotoList();
      await accountPage.clickNew();
    });
    await test.step('2. Fill all fields (Parent Account: see TC_ACC_006)', async () => {
      await accountPage.dismissDuplicateAlerts();
      await accountPage.fillAccountName(name);
      for (const [label, value] of Object.entries(d.text)) await accountPage.field(label).fill(value);
      for (const [label, value] of Object.entries(d.picklists)) await accountPage.pickPicklist(label, value);
      for (const prefix of ['Billing ', 'Shipping ']) await accountPage.pickCountryAndState(d.country, d.state, prefix);
    });
    await test.step('3. Save', async () => {
      await accountPage.clickSave();
      await accountPage.waitForRecordPage();
    });
    await test.step('Verify: all values displayed on the Details tab', async () => {
      for (const [label, value] of Object.entries({ ...d.shown, ...d.picklists, 'Account Name': name })) {
        expect.soft(await accountPage.recordFieldValue(label), label).toBe(value);
      }
    });
  });

  test('TC_ACC_003 – Save Account with blank Account Name', { tag: ['@ACC', '@ui'] }, async ({ page, accountPage }) => {
    const d = accounts.TC_ACC_003;

    await test.step('1. Accounts > New', async () => {
      await accountPage.gotoList();
      await accountPage.clickNew();
    });
    await test.step('2. Fill Phone only', async () => accountPage.field('Phone').fill(d.phone));
    await test.step('3. Save', async () => accountPage.clickSave());
    await test.step('Verify: save blocked with the field error; nothing saved', async () => {
      await expect(accountPage.fieldError(d.fieldErrorLabel)).toContainText(d.fieldError);
      await expect(accountPage.errorSummary).toContainText(d.fieldErrorLabel);
      await expect(accountPage.modal).toBeVisible();
      await expect(page).toHaveURL(/\/lightning\/o\/Account\//);
    });
    await test.step('Clean-up: abandon the unsaved form', async () => accountPage.abandonForm());
  });

  test('TC_ACC_005 – Edit and delete an Account', { tag: ['@ACC', '@ui'] }, async ({ page, accountPage, data }) => {
    const d = accounts.TC_ACC_005;
    const name = data.name(d.object);
    let id;

    await test.step('1. Setup: create the Account; it can be found in the list', async () => {
      id = await accountPage.createAccount(name);
      await accountPage.openListView('Account', 'AllAccounts');
      await accountPage.searchList(name, 1); // otherwise "not found" after the delete would prove nothing
    });
    await test.step('2. Edit: change Rating to Hot; Save', async () => {
      await accountPage.openRecord(id);
      await accountPage.clickEdit();
      await accountPage.pickPicklist('Rating', d.rating);
      await accountPage.clickSave();
      await accountPage.modal.waitFor({ state: 'hidden' });
      await expect(async () => expect(await accountPage.recordFieldValue('Rating')).toBe(d.rating)).toPass({ timeout: 15_000 });
    });
    await test.step('3. Delete > confirm: confirmation and toast', async () => {
      await accountPage.deleteRecord(d.confirmation);
      await expect(accountPage.toastMessage()).toContainText(d.toastTemplate.replace('{name}', name));
      await expect(page).toHaveURL(/\/lightning\/o\/Account\//);
    });
    await test.step('Verify: the Account is no longer in the list', async () => {
      await accountPage.openListView('Account', 'AllAccounts');
      await accountPage.searchList(name, 0);
    });
  });

  test('TC_ACC_006 – Set Parent Account (hierarchy)', { tag: ['@ACC', '@ui'] }, async ({ accountPage, data }) => {
    const d = accounts.TC_ACC_006;
    const parent = data.name(d.parentObject);
    const child = data.name(d.childObject);

    await test.step('1. Setup: create the parent and child Accounts', async () => {
      await accountPage.createAccount(parent);
      await accountPage.openRecord(await accountPage.createAccount(child));
    });
    await test.step('2-4. Edit the child: select the Parent Account; Save', async () => {
      await accountPage.clickEdit();
      await accountPage.pickLookup('Parent Account', parent);
      await accountPage.clickSave();
      await accountPage.modal.waitFor({ state: 'hidden' });
      await expect(await accountPage.recordFieldLink('Parent Account', { name: parent })).toBeVisible();
    });
    await test.step('5. View Account Hierarchy: the child is under the parent', async () => {
      await accountPage.openHierarchy();
      await expect(accountPage.hierarchyRows).toHaveCount(2);
      await expect(accountPage.hierarchyRows.nth(0)).toContainText(parent);
      await expect(accountPage.hierarchyRows.nth(0)).toHaveAttribute('aria-level', '1');
      await expect(accountPage.hierarchyRows.nth(1)).toContainText(child);
      await expect(accountPage.hierarchyRows.nth(1)).toHaveAttribute('aria-level', '2');
    });
  });

  test('TC_ACC_007 – Account cannot be its own parent', { tag: ['@ACC', '@ui'] }, async ({ accountPage, data }) => {
    const d = accounts.TC_ACC_007;
    const name = data.name(d.object);
    let id;

    await test.step('1. Setup: create the Account', async () => {
      id = await accountPage.createAccount(name);
      await accountPage.openRecord(id);
    });
    await test.step('2-4. Edit: set the Account as its own Parent Account; Save', async () => {
      await accountPage.clickEdit();
      await accountPage.pickLookup('Parent Account', name);
      await accountPage.clickSave();
    });
    await test.step('Verify: save blocked with the hierarchy-loop error; parent stays empty', async () => {
      await expect(accountPage.fieldError('Parent Account')).toContainText(d.fieldError);
      await expect(accountPage.modal).toBeVisible();
      await accountPage.abandonForm();
      await accountPage.openRecord(id);
      expect(await accountPage.recordFieldValue('Parent Account')).toBe('');
    });
  });

  test('TC_ACC_008 – Related Contacts and Opportunities on Account', { tag: ['@ACC', '@ui'] }, async ({ accountPage, contactPage, opportunityPage, data }) => {
    const d = accounts.TC_ACC_008;
    const [account, contact, opportunity] = [d.accountObject, d.contactObject, d.opportunityObject].map((o) => data.name(o));
    let id;

    await test.step('Pre-condition: an Account with one Contact and one Opportunity', async () => {
      id = await accountPage.createAccount(account);
      await contactPage.createContact({ lastName: contact, accountName: account });
      await opportunityPage.gotoList();
      await opportunityPage.clickNew();
      await opportunityPage.fillRequired({ name: opportunity, closeDate: data.dateFromToday(30), stage: d.stage });
      await opportunityPage.pickAccount(account);
      await opportunityPage.clickSave();
      await opportunityPage.waitForRecordPage();
    });
    await test.step('1. Open the Account > Related tab: linked records with counts', async () => {
      await accountPage.openRecord(id);
      await accountPage.openRelatedTab();
      await expect(accountPage.relatedList('Contacts')).toContainText(/Contacts\s*\(1\)/);
      await expect(accountPage.relatedList('Contacts').getByRole('link', { name: contact })).toBeVisible();
      await expect(accountPage.relatedList('Opportunities')).toContainText(/Opportunities\s*\(1\)/);
      await expect(accountPage.relatedList('Opportunities').getByRole('link', { name: opportunity })).toBeVisible();
    });
  });
});
