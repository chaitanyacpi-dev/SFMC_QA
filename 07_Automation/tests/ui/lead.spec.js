const { test, expect } = require('../../fixtures/test-fixtures');
const leads = require('../../test-data/leads.json');

test.describe('Leads', () => {
  test.beforeEach(async ({ homePage }) => {
    await homePage.goto();
  });

  test('TC_LEAD_001 – Create Lead with required fields only', { tag: ['@LEAD', '@ui', '@smoke'] }, async ({ homePage, leadPage, data }) => {
    const d = leads.TC_LEAD_001;
    const lastName = data.name(d.lastNameObject);
    const company = data.fill(d.companyTemplate);

    await test.step('1. Leads tab > New', async () => {
      await homePage.openTab('Leads');
      await leadPage.clickNew();
    });
    await test.step('2. Enter Last Name and Company (Lead Status keeps default)', async () => {
      await leadPage.fillNewLead({ lastName, company });
      await expect(leadPage.leadStatus).toHaveText(d.expectedStatus);
    });
    await test.step('3. Click Save', async () => {
      await leadPage.clickSave();
    });
    await test.step(`Verify: toast 'Lead "${lastName}" was created.', record page, Lead Status, Owner`, async () => {
      await expect(leadPage.toastMessage()).toContainText(d.toastTemplate.replace('{name}', lastName));
      await expect(leadPage.page).toHaveURL(/\/lightning\/r\/(Lead\/)?00Q\w+\/view/);
      await expect(leadPage.recordTitle()).toContainText(lastName);
      expect(await leadPage.recordFieldValue('Lead Status')).toBe(d.expectedStatus);
      const userId = await leadPage.currentUserId();
      await expect(await leadPage.recordFieldLink('Lead Owner', { hrefContains: userId.slice(0, 15) })).toBeVisible();
    });
  });

  test('TC_LEAD_003 – Save Lead with Last Name blank', { tag: ['@LEAD', '@ui', '@smoke'] }, async ({ homePage, leadPage }) => {
    const d = leads.TC_LEAD_003;

    await test.step('1. Leads > New', async () => {
      await homePage.openTab('Leads');
      await leadPage.clickNew();
    });
    await test.step('2. Fill Company only', async () => {
      await leadPage.fillNewLead({ company: d.company });
    });
    await test.step('3. Save', async () => {
      await leadPage.clickSave();
    });
    await test.step("Verify: save blocked; 'Complete this field' on Last Name; error summary at top", async () => {
      // The help element also holds the field label as assistive text ("Last Name" + message).
      await expect(leadPage.fieldError(d.fieldErrorLabel)).toContainText(d.fieldError);
      await expect(leadPage.errorSummaryHeading).toHaveText(d.errorSummary);
      await expect(leadPage.errorSummary).toContainText(d.errorSummaryFields);
      await expect(leadPage.lastNameInput).toBeVisible(); // New Lead dialog still open
      await expect(leadPage.lastNameInput).toHaveValue('');
      await expect(leadPage.page).toHaveURL(/\/lightning\/o\/Lead\//); // no record page opened
    });
    await test.step('Clean-up: abandon the unsaved form (nothing saved)', async () => {
      await leadPage.abandonForm();
    });
  });

  test('TC_LEAD_021 – Convert Lead creating Account, Contact and Opportunity', { tag: ['@LEAD', '@ui', '@smoke'] }, async ({ leadPage, data }) => {
    const d = leads.TC_LEAD_021;
    const lastName = data.name(d.lastNameObject);
    const company = data.fill(d.companyTemplate);
    let leadId;
    const dialog = leadPage.convertDialog();

    await test.step(`Set-up: create Lead ${lastName} with Company ${company}`, async () => {
      leadId = await leadPage.createLead({ lastName, company });
      expect(leadId).toBeTruthy();
    });
    await test.step('1. Open the Lead', async () => {
      await leadPage.openRecord(leadId);
      await expect(leadPage.recordTitle()).toContainText(lastName);
    });
    await test.step('2. Click Convert', async () => {
      await leadPage.clickConvert();
    });
    await test.step("3. Keep 'Create New' for Account, Contact, Opportunity; set Converted Status", async () => {
      for (const section of ['Account', 'Contact', 'Opportunity']) {
        await expect(dialog.createNewRadio(section), `${section}: Create New`).toBeChecked();
      }
      await dialog.setConvertedStatus(d.convertedStatus);
      expect(await dialog.convertedStatusValue()).toContain(d.convertedStatus);
    });
    await test.step('4. Click Convert', async () => {
      await dialog.submit();
    });
    await test.step("Verify: 'Your lead has been converted' with links to new Account, Contact, Opportunity; records exist and are linked", async () => {
      await expect(dialog.success).toContainText(d.successHeading);
      const links = await dialog.convertedRecordLinks();
      expect(Object.keys(links).sort(), 'links to new Account, Contact, Opportunity').toEqual(['account', 'contact', 'opportunity']);
      expect(links.account.name).toBe(company);
      expect(links.contact.name).toContain(lastName);
      expect(links.opportunity.name).toContain(company);
      expect(links.account.id).toMatch(/^001/);
      expect(links.contact.id).toMatch(/^003/);
      expect(links.opportunity.id).toMatch(/^006/);

      // Records exist and are linked: Contact and Opportunity both point to the new Account.
      await leadPage.open(`/lightning/r/Contact/${links.contact.id}/view`);
      await expect(await leadPage.recordFieldLink('Account Name', { name: company })).toBeVisible();
      await leadPage.open(`/lightning/r/Opportunity/${links.opportunity.id}/view`);
      await expect(await leadPage.recordFieldLink('Account Name', { name: company })).toBeVisible();
    });
  });

  test('TC_LEAD_002 – Create Lead with all fields', { tag: ['@LEAD', '@ui'] }, async ({ homePage, leadPage, data }) => {
    const d = leads.TC_LEAD_002;
    const lastName = data.name(d.lastNameObject);
    const company = data.fill(d.companyTemplate);
    const email = data.fill(d.emailTemplate);
    const picked = {};

    await test.step('1. Leads tab > New', async () => {
      await homePage.openTab('Leads');
      await leadPage.clickNew();
    });
    await test.step('2. Fill every field on the form', async () => {
      await leadPage.dismissDuplicateAlerts();
      await leadPage.fillNewLead({ lastName, company });
      await leadPage.field('Email').fill(email);
      for (const [label, value] of Object.entries(d.text)) await leadPage.field(label).fill(value);
      for (const [label, value] of Object.entries(d.picklists)) await leadPage.pickPicklist(label, value);
      for (const label of d.anyValuePicklists) {
        picked[label] = (await leadPage.picklistValues(label))[1]; // the first value after --None--
        await leadPage.pickPicklist(label, picked[label]);
      }
      await leadPage.pickCountryAndState(d.country, d.state);
    });
    await test.step('3. Save', async () => {
      await leadPage.clickSave();
      await expect(leadPage.page).toHaveURL(/\/lightning\/r\/(Lead\/)?00Q\w+\/view/);
    });
    await test.step('Verify: all values displayed on the Details tab', async () => {
      const expected = { ...d.shown, ...picked, Name: `${d.picklists.Salutation} ${d.text['First Name']} ${lastName}`, Company: company, Email: email };
      for (const [label, value] of Object.entries(expected)) {
        expect.soft(await leadPage.recordFieldValue(label), label).toBe(value);
      }
    });
  });

  test('TC_LEAD_004 – Save Lead with Company blank', { tag: ['@LEAD', '@ui'] }, async ({ homePage, leadPage, data }) => {
    const d = leads.TC_LEAD_004;
    const lastName = data.name(d.lastNameObject);

    await test.step('1. Leads > New', async () => {
      await homePage.openTab('Leads');
      await leadPage.clickNew();
    });
    await test.step('2. Fill Last Name only', async () => leadPage.fillNewLead({ lastName }));
    await test.step('3. Save', async () => leadPage.clickSave());
    await test.step('Verify: save blocked with the field error; nothing saved', async () => {
      await expect(leadPage.fieldError(d.fieldErrorLabel)).toContainText(d.fieldError);
      await expect(leadPage.errorSummary).toContainText(d.fieldErrorLabel);
      await expect(leadPage.lastNameInput).toHaveValue(lastName); // form still open
      await expect(leadPage.page).toHaveURL(/\/lightning\/o\/Lead\//);
    });
    await test.step('Clean-up: abandon the unsaved form', async () => leadPage.abandonForm());
  });

  test('TC_LEAD_005 – Save Lead with Lead Status set to --None--', { tag: ['@LEAD', '@ui'] }, async ({ homePage, leadPage, data }) => {
    const d = leads.TC_LEAD_005;
    const lastName = data.name(d.lastNameObject);
    const company = data.fill(d.companyTemplate);

    await test.step('1. Leads > New', async () => {
      await homePage.openTab('Leads');
      await leadPage.clickNew();
    });
    await test.step('2. Fill Last Name, Company', async () => leadPage.fillNewLead({ lastName, company }));
    await test.step("3. Set Lead Status to '--None--'", async () => {
      await leadPage.pickPicklist('Lead Status', d.status);
      await expect(leadPage.leadStatus).toHaveText(d.status);
    });
    await test.step('4. Save', async () => leadPage.clickSave());
    await test.step('Verify: save blocked with the field error; nothing saved', async () => {
      await expect(leadPage.fieldError(d.fieldErrorLabel)).toContainText(d.fieldError);
      await expect(leadPage.errorSummary).toContainText(d.fieldErrorLabel);
      await expect(leadPage.lastNameInput).toHaveValue(lastName); // form still open
      await expect(leadPage.page).toHaveURL(/\/lightning\/o\/Lead\//);
    });
    await test.step('Clean-up: abandon the unsaved form', async () => leadPage.abandonForm());
  });

  test('TC_LEAD_006 – Verify Lead Status picklist values', { tag: ['@LEAD', '@ui'] }, async ({ homePage, leadPage }) => {
    const d = leads.TC_LEAD_006;
    await test.step('1. Leads > New: default value', async () => {
      await homePage.openTab('Leads');
      await leadPage.clickNew();
      await expect(leadPage.leadStatus).toHaveText(d.default);
    });
    await test.step('2. Open Lead Status picklist: values', async () => {
      expect(await leadPage.picklistValues('Lead Status')).toEqual(d.values);
    });
    await test.step('Clean-up: cancel the form', async () => leadPage.cancelForm());
  });

  test('TC_LEAD_007 – Verify Lead Source, Rating, Salutation picklists', { tag: ['@LEAD', '@ui'] }, async ({ homePage, leadPage }) => {
    const d = leads.TC_LEAD_007;
    await test.step('1. Leads > New', async () => {
      await homePage.openTab('Leads');
      await leadPage.clickNew();
    });
    for (const [label, values] of Object.entries(d.picklists)) {
      await test.step(`2. Open ${label}: values`, async () => {
        expect(await leadPage.picklistValues(label)).toEqual(values);
      });
    }
    await test.step('Clean-up: cancel the form', async () => leadPage.cancelForm());
  });

  test('TC_LEAD_008 – Invalid email format on Lead', { tag: ['@LEAD', '@ui'] }, async ({ homePage, leadPage, data }) => {
    const d = leads.TC_LEAD_008;
    const lastName = data.name(d.lastNameObject);
    const company = data.fill(d.companyTemplate);

    await test.step('1. Leads > New', async () => {
      await homePage.openTab('Leads');
      await leadPage.clickNew();
    });
    await test.step('2. Fill Last Name, Company', async () => leadPage.fillNewLead({ lastName, company }));
    await test.step('3. Enter invalid email', async () => leadPage.field(d.label).fill(d.value));
    await test.step('4. Save', async () => leadPage.clickSave());
    await test.step('Verify: save blocked with the field error; nothing saved', async () => {
      await expect(leadPage.fieldError(d.label)).toContainText(d.fieldError);
      await expect(leadPage.errorSummary).toContainText(d.label);
      await expect(leadPage.lastNameInput).toHaveValue(lastName); // form still open
      await expect(leadPage.page).toHaveURL(/\/lightning\/o\/Lead\//);
    });
    await test.step('Clean-up: abandon the unsaved form', async () => leadPage.abandonForm());
  });

  test('TC_LEAD_009 – Non-numeric value in No. of Employees', { tag: ['@LEAD', '@ui'] }, async ({ homePage, leadPage, data }) => {
    const d = leads.TC_LEAD_009;
    const lastName = data.name(d.lastNameObject);
    const company = data.fill(d.companyTemplate);

    await test.step('1. Leads > New', async () => {
      await homePage.openTab('Leads');
      await leadPage.clickNew();
    });
    await test.step('2. Fill Last Name, Company', async () => leadPage.fillNewLead({ lastName, company }));
    await test.step('3. Enter letters in No. of Employees', async () => leadPage.field(d.label).fill(d.value));
    await test.step('4. Save', async () => leadPage.clickSave());
    await test.step('Verify: save blocked with the field error; nothing saved', async () => {
      await expect(leadPage.fieldError(d.label)).toContainText(d.fieldError);
      await expect(leadPage.errorSummary).toContainText(d.label);
      await expect(leadPage.lastNameInput).toHaveValue(lastName); // form still open
      await expect(leadPage.page).toHaveURL(/\/lightning\/o\/Lead\//);
    });
    await test.step('Clean-up: abandon the unsaved form', async () => leadPage.abandonForm());
  });

  test('TC_LEAD_011 – Last Name maximum length (80 chars)', { tag: ['@LEAD', '@ui'] }, async ({ homePage, leadPage, data }) => {
    const d = leads.TC_LEAD_011;
    const max = data.name(d.lastNameObject).padEnd(d.maxLength, 'A'); // QA_ prefix, then A's
    const company = data.fill(d.companyTemplate);

    await test.step('1-2. New Lead with an 80-character Last Name: saved in full', async () => {
      await leadPage.createLead({ lastName: max, company });
      await expect(leadPage.recordTitle()).toHaveText(max);
    });
    await test.step('3. Type 81 characters: the 81st is not accepted', async () => {
      await homePage.openTab('Leads');
      await leadPage.clickNew();
      await leadPage.lastName.pressSequentially(`${max}B`); // typed, because fill() ignores the length limit
      await expect(leadPage.lastName).toHaveValue(max);
    });
    await test.step('Clean-up: abandon the unsaved form', async () => leadPage.abandonForm());
  });

  test('TC_LEAD_012 – Edit a Lead', { tag: ['@LEAD', '@ui'] }, async ({ leadPage, data }) => {
    const d = leads.TC_LEAD_012;
    const lastName = data.name(d.lastNameObject);
    const company = data.fill(d.companyTemplate);

    await test.step('Set-up: create the Lead', async () => {
      const id = await leadPage.createLead({ lastName, company });
      await leadPage.openRecord(id);
    });
    await test.step('2. Click Edit', async () => leadPage.clickEdit());
    await test.step('3. Change Rating and Lead Status', async () => {
      await leadPage.pickPicklist('Rating', d.rating);
      await leadPage.pickPicklist('Lead Status', d.status);
    });
    await test.step('4. Save: toast, new values, path', async () => {
      await leadPage.clickSave();
      await expect(leadPage.toastMessage()).toContainText(d.toastTemplate.replace('{name}', lastName));
      await expect(leadPage.pathCurrentStep()).toContainText(d.status);
      expect(await leadPage.recordFieldValue('Rating')).toBe(d.rating);
      expect(await leadPage.recordFieldValue('Lead Status')).toBe(d.status);
    });
  });

  test('TC_LEAD_013 – Inline edit a Lead field', { tag: ['@LEAD', '@ui'] }, async ({ leadPage, data }) => {
    const d = leads.TC_LEAD_013;
    const lastName = data.name(d.lastNameObject);
    const company = data.fill(d.companyTemplate);

    await test.step('Set-up: create the Lead', async () => {
      const id = await leadPage.createLead({ lastName, company });
      await leadPage.openRecord(id);
    });
    await test.step('2. Click the pencil on Title, enter a value', async () => {
      const title = await leadPage.startInlineEdit('Title');
      await title.fill(d.title);
      await expect(leadPage.modal, 'no full edit form').toHaveCount(0);
    });
    await test.step('3. Save: Title updated, also after a reload', async () => {
      await leadPage.saveInlineEdit();
      expect(await leadPage.recordFieldValue('Title')).toBe(d.title);
      await leadPage.page.reload();
      await leadPage.waitForLightning();
      expect(await leadPage.recordFieldValue('Title')).toBe(d.title);
    });
  });

  test('TC_LEAD_014 – Cancel Lead edit discards changes', { tag: ['@LEAD', '@ui'] }, async ({ leadPage, data }) => {
    const d = leads.TC_LEAD_014;
    const lastName = data.name(d.lastNameObject);
    const company = data.fill(d.companyTemplate);

    await test.step('Set-up: create the Lead', async () => {
      const id = await leadPage.createLead({ lastName, company });
      await leadPage.openRecord(id);
    });
    await test.step('1. Edit', async () => leadPage.clickEdit());
    await test.step('2. Change Company', async () => {
      await leadPage.company.fill(d.changedCompany);
      await expect(leadPage.company).toHaveValue(d.changedCompany);
    });
    await test.step('3. Click Cancel: Company keeps its original value, also after a reload', async () => {
      await leadPage.cancelForm();
      expect(await leadPage.recordFieldValue('Company')).toBe(company);
      await leadPage.page.reload();
      await leadPage.waitForLightning();
      expect(await leadPage.recordFieldValue('Company')).toBe(company);
    });
  });

  test('TC_LEAD_015 – Delete a Lead', { tag: ['@LEAD', '@ui'] }, async ({ leadPage, data }) => {
    const d = leads.TC_LEAD_015;
    const lastName = data.name(d.lastNameObject);
    const company = data.fill(d.companyTemplate);
    let id;

    await test.step('1. Setup: create the Lead; it can be found by search', async () => {
      id = await leadPage.createLead({ lastName, company });
      await leadPage.openListView('Lead', 'AllOpenLeads');
      await leadPage.searchList(lastName, 1); // otherwise "not found" after the delete would prove nothing
    });
    await test.step('2. Open the Lead', async () => {
      await leadPage.openRecord(id);
      await expect(leadPage.recordTitle()).toContainText(lastName);
    });
    await test.step('3-4. Delete and confirm: toast, back on the list', async () => {
      await leadPage.deleteRecord();
      await expect(leadPage.toastMessage()).toContainText(d.toastTemplate.replace('{name}', lastName));
      await expect(leadPage.page).toHaveURL(/\/lightning\/o\/Lead\//);
    });
    await test.step('Verify: the Lead is no longer found', async () => {
      await leadPage.openListView('Lead', 'AllOpenLeads');
      await leadPage.searchList(lastName, 0);
    });
  });

  test('TC_LEAD_016 – Switch Lead list views', { tag: ['@LEAD', '@ui'] }, async ({ leadPage }) => {
    const d = leads.TC_LEAD_016;
    await test.step('1. Leads tab', async () => leadPage.gotoList());
    for (const name of d.listViews) {
      await test.step(`2. Choose '${name}': it loads with an item count`, async () => {
        await leadPage.selectListView(name);
        await expect(leadPage.listTitle()).toContainText(name);
        await expect(leadPage.listStatus).toContainText(/^\d+\+? items?\b/);
      });
    }
  });

  test('TC_LEAD_017 – Search within the Lead list', { tag: ['@LEAD', '@ui'] }, async ({ leadPage, data }) => {
    const d = leads.TC_LEAD_017;
    const lastName = data.name(d.lastNameObject);
    const company = data.fill(d.companyTemplate);

    await test.step('Set-up: create the Lead', async () => leadPage.createLead({ lastName, company }));
    await test.step('1. Leads > All Open Leads', async () => leadPage.openListView('Lead', 'AllOpenLeads'));
    await test.step('2. Search this list: only the matching lead is listed', async () => {
      await leadPage.searchList(lastName, 1);
      await expect(leadPage.listRow(lastName)).toHaveCount(1);
    });
  });

  test('TC_LEAD_018 – Mass Change Status on Leads', { tag: ['@LEAD', '@ui'] }, async ({ leadPage, data }) => {
    const d = leads.TC_LEAD_018;
    const selected = d.selectedObjects.map((o) => data.name(o));
    const control = data.name(d.controlObject);
    const company = data.fill(d.companyTemplate);

    await test.step('1. Setup: two Leads to change and one that must stay unchanged', async () => {
      for (const lastName of [...selected, control]) await leadPage.createLead({ lastName, company });
    });
    await test.step('2. All Open Leads; search this list for the three Leads', async () => {
      await leadPage.openListView('Lead', 'AllOpenLeads');
      await leadPage.searchList(company, 3);
    });
    await test.step('3. Select only the two Leads', async () => {
      for (const lastName of selected) await leadPage.selectRow(lastName);
    });
    await test.step(`4. Change Status to '${d.after}', Save`, async () => {
      await leadPage.clickChangeStatus();
      await expect(leadPage.changeStatusDialog()).toContainText('2 leads selected');
      await leadPage.changeStatusTo(d.after);
    });
    await test.step('Verify: both changed, the third Lead unchanged', async () => {
      await leadPage.openListView('Lead', 'AllOpenLeads');
      await leadPage.searchList(company, 3);
      for (const lastName of selected) await expect(leadPage.listRow(lastName)).toContainText(d.after);
      await expect(leadPage.listRow(control)).toContainText(d.before);
    });
  });

  test('TC_LEAD_019 – Change Status with no lead selected', { tag: ['@LEAD', '@ui'] }, async ({ leadPage }) => {
    const d = leads.TC_LEAD_019;
    await test.step('Open a Leads list', async () => leadPage.openListView('Lead', 'AllOpenLeads'));
    await test.step("1. Click 'Change Status' without selecting rows: message, no dialog", async () => {
      await leadPage.clickChangeStatus();
      await expect(leadPage.toastMessage()).toContainText(d.message);
      await expect(leadPage.changeStatusDialog()).toHaveCount(0);
    });
  });

  test('TC_LEAD_022 – Convert Lead without creating Opportunity', { tag: ['@LEAD', '@ui'] }, async ({ leadPage, accountPage, data }) => {
    const d = leads.TC_LEAD_022;
    const lastName = data.name(d.lastNameObject);
    const company = data.fill(d.companyTemplate);
    const dialog = leadPage.convertDialog();

    await test.step('1. Setup: create the Lead', async () => {
      await leadPage.openRecord(await leadPage.createLead({ lastName, company }));
    });
    await test.step('2. Click Convert', async () => leadPage.clickConvert());
    await test.step("3. Tick 'Don't create an opportunity upon conversion'", async () => {
      await dialog.skipOpportunity();
      await dialog.setConvertedStatus(d.convertedStatus);
    });
    await test.step('4. Click Convert', async () => dialog.submit());
    await test.step('Verify: Account and Contact created, no Opportunity', async () => {
      const links = await dialog.convertedRecordLinks();
      expect(Object.keys(links).sort()).toEqual(['account', 'contact']);
      expect(links.account.name).toBe(company);
      expect(links.contact.name).toContain(lastName);
      await accountPage.open(`/lightning/r/Account/${links.account.id}/related/Opportunities/view`);
      await expect(accountPage.listStatus).toContainText(/^0 items\b/);
    });
  });

  test('TC_LEAD_023 – Convert Lead into an existing Account', { tag: ['@LEAD', '@ui'] }, async ({ leadPage, accountPage, data }) => {
    const d = leads.TC_LEAD_023;
    const account = data.name(d.accountObject);
    const lastName = data.name(d.lastNameObject);
    const dialog = leadPage.convertDialog();
    let accountId;

    await test.step('1. Setup: create the Account', async () => {
      accountId = await accountPage.createAccount(account);
    });
    await test.step('2. Setup: create the Lead with the same Company', async () => {
      await leadPage.openRecord(await leadPage.createLead({ lastName, company: account }));
    });
    await test.step('3. Click Convert', async () => leadPage.clickConvert());
    await test.step("4. Account: 'Choose Existing', select the Account", async () => {
      await dialog.chooseExistingAccount(account);
      await dialog.setConvertedStatus(d.convertedStatus);
    });
    await test.step('5. Click Convert', async () => dialog.submit());
    await test.step('Verify: Contact is under the existing Account; only one such Account exists', async () => {
      const links = await dialog.convertedRecordLinks();
      expect(links.account.id.slice(0, 15)).toBe(accountId.slice(0, 15));
      expect(links.contact.name).toContain(lastName);
      await leadPage.open(`/lightning/r/Contact/${links.contact.id}/view`);
      await expect(await leadPage.recordFieldLink('Account Name', { name: account })).toBeVisible();
      await accountPage.openListView('Account', 'AllAccounts');
      await accountPage.searchList(account, 1);
    });
  });
});
