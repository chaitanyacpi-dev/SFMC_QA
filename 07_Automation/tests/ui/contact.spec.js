const { test, expect } = require('../../fixtures/test-fixtures');
const records = require('../../test-data/records.json');
const contacts = require('../../test-data/contacts.json');

test.describe('Contacts', () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.goto();
  });

  test('TC_CON_001 – Create Contact linked to an Account', { tag: ['@CON', '@ui', '@smoke'] }, async ({ homePage, accountPage, contactPage, data }) => {
    const accountName = data.name(records.account.object);
    const lastName = data.name(records.contact.object);
    let accountId;

    await test.step(`Pre-condition: Account exists (create ${accountName})`, async () => {
      accountId = await accountPage.createAccount(accountName);
      expect(accountId).toBeTruthy();
      await homePage.goto();
    });
    await test.step('1. Contacts > New', async () => {
      await homePage.openTab('Contacts');
      await contactPage.clickNew();
    });
    await test.step('2. Enter Last Name and pick Account Name', async () => {
      await contactPage.fillLastName(lastName);
      await contactPage.pickAccount(accountName);
    });
    await test.step('3. Save', async () => {
      await contactPage.clickSave();
    });
    await test.step("Verify: Contact created; Account Name link shown; contact listed in the Account's Contacts related list", async () => {
      await expect(contactPage.toastMessage()).toContainText(records.contact.toastTemplate.replace('{name}', lastName));
      await contactPage.waitForRecordPage();
      await expect(await contactPage.accountNameLink(accountName)).toBeVisible();

      await accountPage.openRecord(accountId);
      await accountPage.openRelatedTab();
      await expect(accountPage.contactsRelatedList().getByRole('link', { name: lastName })).toBeVisible();
    });
  });

  test('TC_CON_002 – Create Contact without Account (private contact)', { tag: ['@CON', '@ui'] }, async ({ homePage, contactPage, data }) => {
    const lastName = data.name(contacts.TC_CON_002.object);

    await test.step('1. Contacts > New', async () => {
      await homePage.openTab('Contacts');
      await contactPage.clickNew();
    });
    await test.step('2. Enter Last Name only', async () => contactPage.fillLastName(lastName));
    await test.step('3. Save: Contact saved with blank Account Name', async () => {
      await contactPage.clickSave();
      await contactPage.waitForRecordPage();
      await expect(contactPage.recordTitle()).toContainText(lastName);
      expect(await contactPage.recordFieldValue('Account Name')).toBe('');
    });
  });

  test('TC_CON_003 – Save Contact with blank Last Name', { tag: ['@CON', '@ui'] }, async ({ page, homePage, contactPage, data }) => {
    const d = contacts.TC_CON_003;

    await test.step('1. Contacts > New', async () => {
      await homePage.openTab('Contacts');
      await contactPage.clickNew();
    });
    await test.step('2. Fill First Name and Email only', async () => {
      await contactPage.field('First Name').fill(d.firstName);
      await contactPage.field('Email').fill(data.email('con'));
    });
    await test.step('3. Save', async () => contactPage.clickSave());
    await test.step('Verify: save blocked with the field error; nothing saved', async () => {
      await expect(contactPage.fieldError(d.fieldErrorLabel)).toContainText(d.fieldError);
      await expect(contactPage.errorSummary).toContainText('Name');
      await expect(contactPage.modal).toBeVisible();
      await expect(page).toHaveURL(/\/lightning\/o\/Contact\//);
    });
    await test.step('Clean-up: abandon the unsaved form', async () => contactPage.abandonForm());
  });

  test("TC_CON_004 – Set 'Reports To' on Contact", { tag: ['@CON', '@ui'] }, async ({ contactPage, data }) => {
    const d = contacts.TC_CON_004;
    const manager = data.name(d.managerObject);
    const report = data.name(d.reportObject);
    let managerId;

    await test.step('1. Setup: create both Contacts', async () => {
      managerId = await contactPage.createContact({ lastName: manager });
      await contactPage.openRecord(await contactPage.createContact({ lastName: report }));
    });
    await test.step('2-4. Edit: choose the manager in Reports To; Save', async () => {
      await contactPage.clickEdit();
      await contactPage.pickLookup('Reports To', manager);
      await contactPage.clickSave();
      await contactPage.modal.waitFor({ state: 'hidden' });
    });
    await test.step('Verify: Reports To links to the manager', async () => {
      const link = await contactPage.recordFieldLink('Reports To', { hrefContains: managerId.slice(0, 15) });
      await expect(link).toHaveText(manager);
    });
  });

  test('TC_CON_005 – Edit and delete a Contact', { tag: ['@CON', '@ui'] }, async ({ page, contactPage, data }) => {
    const d = contacts.TC_CON_005;
    const lastName = data.name(d.object);

    await test.step('1. Setup: create the Contact', async () => {
      await contactPage.openRecord(await contactPage.createContact({ lastName }));
    });
    await test.step('2. Edit: change Title; Save', async () => {
      await contactPage.clickEdit();
      await contactPage.field('Title').fill(d.title);
      await contactPage.clickSave();
      await contactPage.modal.waitFor({ state: 'hidden' });
      await expect(async () => expect(await contactPage.recordFieldValue('Title')).toBe(d.title)).toPass({ timeout: 15_000 });
    });
    await test.step('3. Delete and confirm: confirmation and toast', async () => {
      await contactPage.deleteRecord(d.confirmation);
      await expect(contactPage.toastMessage()).toContainText(d.toastTemplate.replace('{name}', lastName));
      await expect(page).toHaveURL(/\/lightning\/o\/Contact\//);
    });
  });

  test('TC_CON_006 – Invalid email on Contact', { tag: ['@CON', '@ui'] }, async ({ page, homePage, contactPage, data }) => {
    const d = contacts.TC_CON_006;

    await test.step('1. Contacts > New', async () => {
      await homePage.openTab('Contacts');
      await contactPage.clickNew();
    });
    await test.step('2. Last Name + invalid Email', async () => {
      await contactPage.fillLastName(data.name(d.object));
      await contactPage.field('Email').fill(d.email);
    });
    await test.step('3. Save', async () => contactPage.clickSave());
    await test.step('Verify: save blocked with the email format error', async () => {
      await expect(contactPage.fieldError('Email')).toContainText(d.fieldError);
      await expect(contactPage.errorSummary).toContainText('Email');
      await expect(contactPage.modal).toBeVisible();
      await expect(page).toHaveURL(/\/lightning\/o\/Contact\//);
    });
    await test.step('Clean-up: abandon the unsaved form', async () => contactPage.abandonForm());
  });

  test('TC_CON_007 – Invalid Birthdate on Contact', { tag: ['@CON', '@ui'] }, async ({ page, homePage, contactPage, data }) => {
    const d = contacts.TC_CON_007;

    for (const value of d.values) {
      await test.step(`Birthdate '${value}': save blocked with the date format error`, async () => {
        await homePage.openTab('Contacts');
        await contactPage.clickNew();
        await contactPage.fillLastName(data.name(d.object));
        await contactPage.field('Birthdate').fill(value);
        await contactPage.field('Birthdate').press('Tab');
        await contactPage.clickSave();
        await expect(contactPage.fieldError('Birthdate')).toContainText(d.fieldError);
        await expect(contactPage.errorSummary).toContainText('Birthdate');
        await expect(contactPage.modal).toBeVisible();
        await expect(page).toHaveURL(/\/lightning\/o\/Contact\//);
        await contactPage.abandonForm();
      });
    }
  });
});
