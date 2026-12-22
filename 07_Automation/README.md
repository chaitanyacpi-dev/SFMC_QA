# SFMC QA – Playwright automation (07_Automation)

Regression suite for the SFMC QA project: Salesforce **Developer Edition** org (non-production),
Lightning app **"Marketing CRM Classic"**. JavaScript, `@playwright/test` **1.66.0** (pinned), Page Object Model.

Only automate TCs that **passed manually** (see the `/qa-automate` skill). Never point this suite at production.

## Layout

```
07_Automation/
  playwright.config.js     projects ui + api, workers 1, html report -> playwright-report/
  global-setup.js          reuses the saved session; logs in with the .env credentials if it has expired
  login.js                 npm run login: visible login window, for when a verification code is needed
  .auth/state.json         Salesforce session (storageState) - NOT committed, never copy/print it
  record.js                run tests, then write the run file and publish the report
  cleanup.js               deletes leftover QA_ test records through the REST API (dry run unless --apply)
  utils/cleanup-core.js    the keep/delete rules of cleanup.js (unit-tested)
  test-data/cleanup-keep.json  records cleanup.js must never delete (ID or QA_ name + reason)
  reporters/run-file-reporter.js   builds the run file (active only under record.js)
  reporters/healing-reporter.js    lists healed locators at the end of a run
  utils/healing.js         self-healing locators: heal(), findNow(), standard fallbacks (fallbacksFor)
  utils/env.js, session.js   credentials from the project-root .env; saved and logged-out browser state
  pages/                   BasePage + page objects (ALL locators live here)
    BasePage.js            spinners, toast, modal, form and record fields, lookups/picklists, list views, related
                           lists, edit/delete, duplicate alert, current user id
    LoginPage.js           username, password, "Remind Me Later" on the phone page
    HomePage.js            app name, nav bar, App Launcher, Quarterly Performance chart, Key Deals
    LeadPage.js            list, New Lead form, record page, Convert dialog (LeadConvertDialog)
    AccountPage.js         list (by URL - Accounts is not in the nav bar), New, record, Related tab
    ContactPage.js         list, New, record
    OpportunityPage.js     list, New, record (Path, Close This Opportunity dialog)
    CampaignPage.js        list view (no "New" for non-Marketing users), refused New Campaign page
    ReportBuilderPage.js   New Report -> type picker (iframe) -> builder -> Run
  fixtures/test-fixtures.js  `test` with page objects + `data` (unique names) + beforeunload handling
  test-data/*.json         per-module data/templates (no accounts, no credentials)
  tests/ui/<module>.spec.js  one spec per module
  tests/unit/              offline tests of utils/healing.js and utils/cleanup-core.js (playwright.unit.config.js, no Salesforce)
  tests/api/               placeholder (needs an OAuth token; not set up)
```

## Conventions

- Test title `"<TC_ID> – <Scenario>"`, tags `@<MODULE> @ui` (+ `@smoke` for the smoke set).
- Steps in `test.step(...)` mirror the manual Test Steps; assertions match the manual Expected Result.
- Locators only in `pages/`; prefer `getByRole`/`getByLabel`. Exceptions are commented (report builder
  iframe and the "We hit a snag." aria-modal hide content from the accessibility tree).
- Every test creates its own data: `QA_<Object>_<ddMMHHmm>_<rnd>` (`data.name('Lead')`). Emails only
  `@example.com`. Only QA_ records are touched; TC_LEAD_015,
  TC_ACC_005 and TC_CON_005 delete, and only the record they created themselves.
- Session: only TC_LGN_001 logs in; no test logs out or clears cookies. Unsaved-form `beforeunload` prompts are accepted;
  other browser dialogs are dismissed.
- Report builder: the "Say Hello to Semantic Models" promo and "Ask Einstein" popover are closed with
  their Close buttons ("Don't show this again" is never ticked). The report is run but not saved.

## Self-healing locators

An element that a test acts on is wrapped in `heal(name, primary, ...fallbacks)` in its page object. If the primary
finds nothing visible for 10 seconds (at most half the action's timeout), the fallbacks are tried in order. A
fallback is used only if it matches **exactly one** visible element. The action runs once only.

A healed test passes, but the heal is reported: at the end of the console output, as a `healed` annotation in the
Playwright report, and for recorded runs in the run file and the report's recommendations. A heal means that the page
changed: check that the change is intended, then repair the primary in `pages/`.

Never healed, on purpose:

- **Assertions** (`expect`), `isVisible()` and `count()`, so that healing cannot turn a defect into a pass.
- An element that is found but disabled or covered.
- Delete, the login page (`LoginPage.js`), and the "New" button on Campaigns, which must be absent.
- Containers, such as the form modal and the list table. They have several CSS alternatives instead.

| Command (PowerShell) | Use |
|----------------------|-----|
| `npm.cmd run test:unit` | tests of the healing code itself; no login |
| `$env:HEAL='audit'; npm.cmd run test:ui; $env:HEAL=$null` | checks that every fallback still finds the same element as its primary. Run it after a Salesforce release |
| `$env:HEAL='drill'; npm.cmd run test:ui; $env:HEAL=$null` | runs on the fallbacks only, as if every primary were broken |
| `$env:HEAL='off'; npm.cmd run test:ui; $env:HEAL=$null` | no healing: a broken locator fails its test |

`audit` and `drill` runs cannot be recorded. Both run the real tests, so they create QA_ records like any other run.

For a new locator: use `fallbacksFor.button / plainButton / field / combobox / option / tab` where one fits, and
write fallbacks without `.first()`, which would hide an ambiguous match. Then run its test with `audit`.

## Login and session

Credentials: `ADMIN_USER` and `ADMIN_PASS` in the project-root `.env` (git-ignored). Never put them in a script.

1. First time, or when a run says Salesforce asks for a verification code: `npm.cmd run login`. Type the code in
   the window and keep "Don't ask again" ticked. The session is saved to `.auth/state.json`.
2. After that, `global-setup.js` reuses the session and logs in again by itself when it has expired. If the
   "Register Your Mobile Phone" page appears, the script clicks "Remind Me Later".

- Do not copy `.auth/state.json` to or from another browser. Each login replaces Salesforce's trust cookie, so
  a shared copy goes stale and Salesforce asks for a code again.
- A wrong password is submitted once only, to avoid a lockout.
- TC_LGN_001 has no trace, and the password is not entered with `fill()`: both would record it in the report.

## Run (Windows PowerShell; use npx.cmd if npx.ps1 is blocked)

```powershell
cd 07_Automation
npm install                      # first time only
npx.cmd playwright install chromium   # first time only

# all UI tests / the smoke set
npx.cmd playwright test --project=ui
npx.cmd playwright test --grep "@smoke"

# specific TCs: in PowerShell use --% so cmd.exe does not treat | as a pipe
npx.cmd --% playwright test --grep "TC_LEAD_001|TC_RPT_001"

# headed / report
npx.cmd playwright test --project=ui --headed
npx.cmd playwright show-report playwright-report
```

### Recorded runs (report + execution log)

```powershell
npm.cmd run record:smoke          # the smoke set
npm.cmd run record:regression     # all UI tests
node record.js --label=leads --grep "@LEAD"                  # any other selection
node record.js --label=retest --grep "TC_LEAD_001|TC_RPT_001"
```

Each one writes `05_Execution/results/autorun_<label>_<date>_<time>.json`, publishes the HTML, PDF and Excel
reports and adds the run to `06_Reports/history/index.html`. The workbook is not changed.

- Plain `playwright test` runs are **not** recorded. The log keeps only the last 15 executions, so use them for debugging.
- The report text states facts only (confidence is "Not assessed"). Failed tests still need triage.
- If login fails, or no test matches, nothing is logged. Exit code 2 = tests passed but publishing failed
  (for example the PDF is open); the command to retry is printed.
- The run file's `data` lists the timestamp suffix of each test's records, for cleanup.

Failures keep a screenshot and a trace (`test-results/`, linked from the HTML report).

## Test-data cleanup

The tests never delete what they create, so QA_ records pile up. The Developer Edition org has only 5 MB of
data storage. Run the cleanup from time to time, for example before a regression:

| Command | What it does |
|---|---|
| `npm.cmd run cleanup` | **dry run**: shows how many records would be deleted and kept, and why. Deletes nothing |
| `node cleanup.js --list` | dry run that also lists every record |
| `npm.cmd run cleanup:apply` | deletes, then writes a log to `05_Execution/cleanup/cleanup_<date>.json` |
| `node cleanup.js --apply --keep-days=7` | keeps the last 7 days instead of 3 |

It handles Leads, Contacts, Opportunities and Accounts (not reports, dashboards or Chatter posts). It uses the
automation's own session (`.auth/state.json`; logs in again from `.env` if it expired) and **never deletes**:
- anything outside a Developer Edition or sandbox org (it refuses to run);
- records whose name (Leads and Contacts: Last Name) does not start with `QA_`, or that another user created;
- records whose ID or QA_ name appears in `SESSION_STATUS.md`, `docs/PROJECT_REFERENCE.md`, `defects.json`,
  `04_Review/*.json`, the manual run files `05_Execution/results/run_*.json` or `test-data/cleanup-keep.json`;
- records created in the last 3 days (`--keep-days`);
- an Account with a Contact or Opportunity that is kept (deleting an Account deletes its children too), and the
  records a kept converted Lead was converted into.

Deleted records stay in the Salesforce Recycle Bin for 15 days; the log lists their IDs. More than 2000 at once
is refused (`--max`). To protect a record, add it to `test-data/cleanup-keep.json`.

## Automated test cases

| TC_ID | Spec | Notes |
|-------|------|-------|
| TC_LGN_001 | tests/ui/login.spec.js | starts logged out; Home, app name, Developer Edition label, avatar |
| TC_NAV_001 | tests/ui/nav.spec.js | 8 tabs in order + Help item after the last tab; app name |
| TC_LEAD_001 | tests/ui/lead.spec.js | toast text, record page, Lead Status, Owner = current user (by user Id) |
| TC_LEAD_003 | tests/ui/lead.spec.js | "Complete this field." on Last Name + "We hit a snag." summary; nothing saved |
| TC_LEAD_021 | tests/ui/lead.spec.js | creates its own lead; checks Create New x3, Converted Status, success links, Contact/Opp linked to Account |
| TC_NAV_002–005 | tests/ui/nav.spec.js | 8 tabs open and are highlighted; App Launcher match / no match; Home cards |
| TC_LEAD_002 | tests/ui/lead.spec.js | every form field incl. Country and State; all values checked on Details; closes the "Similar Records Exist" alert |
| TC_LEAD_004–009, 011 | tests/ui/lead.spec.js | required fields, picklist values, Email and number formats, 80-character Last Name |
| TC_LEAD_012–015 | tests/ui/lead.spec.js | edit, inline edit, cancel, delete (checked in the list, not in global search or the Recycle Bin); each creates its own Lead |
| TC_LEAD_016–019 | tests/ui/lead.spec.js | list views, list search, mass Change Status (a third Lead proves nothing else changes), no selection |
| TC_LEAD_022, 023 | tests/ui/lead.spec.js | convert without Opportunity; convert into an existing Account |
| TC_ACC_001 | tests/ui/account.spec.js | list opened by URL; toast, record page, Owner |
| TC_ACC_002, 003, 005 | tests/ui/account.spec.js | all fields checked on Details; blank name; edit Rating, then delete its own Account |
| TC_ACC_006, 007 | tests/ui/account.spec.js | child at level 2 in View Account Hierarchy; an Account cannot be its own parent |
| TC_ACC_008 | tests/ui/account.spec.js | creates an Account, Contact and Opportunity; related lists show (1) and the names |
| TC_CON_001 | tests/ui/contact.spec.js | creates its own account; Account Name link + Contacts related list |
| TC_CON_002, 003 | tests/ui/contact.spec.js | private Contact (blank Account Name); blank Last Name |
| TC_CON_004, 005 | tests/ui/contact.spec.js | Reports To links to the manager; edit Title, then delete its own Contact |
| TC_CON_006, 007 | tests/ui/contact.spec.js | Email and Birthdate format errors; nothing saved |
| TC_OPP_001 | tests/ui/opportunity.spec.js | creates its own account; Close Date today+30, Probability 10%, Path Prospecting |
| TC_OPP_002, 003 | tests/ui/opportunity.spec.js | required-field errors; the 10 stages in order |
| TC_OPP_004 | tests/ui/opportunity.spec.js | Probability follows Stage in the Edit form and after Save |
| TC_OPP_005–007 | tests/ui/opportunity.spec.js | Path: Mark as Current Stage; Closed Won (100%, $25,000.00); Closed Lost (0%) |
| TC_OPP_009 | tests/ui/opportunity.spec.js | Close Date yesterday is saved and shown; Salesforce shows no overdue marking |
| TC_OPP_010 | tests/ui/opportunity.spec.js | makes its own Closed Won opportunity; Home chart + $25,000; listed in Key Deals |
| TC_CAMP_001 | tests/ui/campaign.spec.js | valid only while the test user is NOT a Marketing User (Q-02) |
| TC_CAMP_002 | tests/ui/campaign.spec.js | privilege error, no form; same condition as TC_CAMP_001 |
| TC_RPT_001 | tests/ui/report.spec.js | creates 2 QA_ leads, adds Lead Status (Lead Source is default), Run, Total Records >= 2 |

Not automated on purpose: TC_LGN_002 (lockout risk), TC_LGN_006 (ends the session), TC_NAV_006 and 007 (change the
saved Home goal), TC_RPT_007 and 008 (dashboard builder).

## Known limits

- TC_LEAD_022 timed out once on 2026-12-15: Convert was clicked and greyed out, but Salesforce never finished and the
  Lead stayed unconverted. It passed 5 of 5 times afterwards. There is no retry on purpose; if it happens again, triage it.
- TC_OPP_010: the browser keeps its copy of Key Deals for about 30 seconds, even when Home is opened again, so the
  test reopens Home until the deal is listed (90 seconds at most). It compares the Home chart before and after, so
  do not close other opportunities while it runs.
- TC_OPP_006 and TC_OPP_010 each add $25,000 to "Closed" on the Home chart in every run.
- QA_ records accumulate (no cleanup by design). TC_RPT_001 reads the unfiltered Leads report: the run
  grid renders rows lazily, so the page object wheel-scrolls until the new leads appear, and "Total
  Records" is read once it stops changing. If the org grows to thousands of leads, add a
  "Last Name starts with QA_" filter to the TC (review F-49).
- Date format assumes the en_US user locale (M/D/YYYY).
