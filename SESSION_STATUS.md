# SFMC QA – Session Status (Handoff)

**Last updated:** 2026-12-21 (triage done; 4 TCs corrected; re-run of 5 TCs: 4 Pass, 1 Fail; 53 TCs automated)

**Current state:** The TCs are signed off and the full manual run (Phase 5) is in progress; the user asked on 2026-12-15 to run every TC that has not been executed and to get a short report per module. Workbook: **Pass 77, Fail 4, Blocked 8, Not Run 6** (95 TCs). Every module has run except the login and logout group (run last). **53 TCs are automated**; the last full regression passed 53/53 (2026-12-20, 11.0 min).

**Triage done (2026-12-21, `04_Review\triage_full_2026-12-21.json`):**
- Test-case errors: TC_ACC_004, 009, 011 and TC_CHAT_002. Corrected with the user's approval on 2026-12-21 and re-run: all four Pass except TC_CHAT_002 (see below).
- Product defects: TC_LEAD_010 (DEF-01, updated) and TC_NAV_007 (new **DEF-02**, Major).
- Not reproducible: TC_LEAD_024 (new OBS-06); the unchanged re-run on 2026-12-21 passed.
- **TC_CHAT_002 re-run (Fail, needs the user's decision):** after Like, the first reload straight afterwards showed 'Like' again; a fresh load and 2 more reloads showed 'Liked', so the Like is stored (re-checked by the main session). This is the same stale pattern as OBS-02. Options: log it as an observation and add a wait or second load to the TC, or keep it Fail.
- Backup of defects.json before triage: `05_Execution\results\backups\defects_before_triage_full_2026-12-21.json`.
- Home goal checked "--" by the main session after triage. The MCP browser session expires overnight: on 2026-12-21 Claude logged in again from `.env` and Salesforce asked for no code.

**Next steps:**
1. Done 2026-12-21: the TC_ACC_004, 009, 011 and TC_CHAT_002 corrections were applied in place (Remarks: "Corrected 2026-12-21 from triage_full_2026-12-21"; backup `03_TestCases\backups\TestCases_v1_20261221_163042_before_triage_full_corrections.xlsx`). `run_rerun2_2026-12-21` was applied and published. Open: the user's decision on TC_CHAT_002 (above). TC_NAV_007 cannot pass until DEF-02 is fixed. TC_LEAD_010 stays Fail while DEF-01 is open. If the MCP browser shows the login page: log in with the `.env` credentials through a temporary code file in `05_Execution\mcp_tmp` that is deleted right after (never echo the password); the user enters a code if Salesforce asks.
2. Apply each run, publish its report and give the user a short module report.
3. Re-run what the approved corrections change; re-publish the affected run reports if triage changes their notes.
4. Last: the run_last group TC_LGN_006, 002–005, 007 (logs out; TC_LGN_002 uses a wrong password once only; TC_LGN_007 needs the user to log in and possibly enter a code).
5. When Marketing User is enabled: run TC_CAMP_003–007.
6. Automation: every TC that passed manually is now scripted, except TC_NAV_006 (agreed manual). Candidates now: TC_OPP_011, SRCH_001–008 and RPT_002–006 (RPT_007/008 stay manual); then CHAT once it passes, and the TCs to re-run.
7. Final report after the full run.

**AUT:** Salesforce **Developer Edition** org, Lightning app **"Marketing CRM Classic"**
**URL:** https://orgfarm-72bcd1bc89-dev-ed.develop.my.salesforce.com (redirects to `...develop.lightning.force.com`)
**Requirement doc:** none supplied. The requirements come from exploring the org on 2026-12-13 and from standard Salesforce behaviour (see Q-01).
**Modules in scope:** LGN, NAV, SRCH, LEAD, ACC, CON, OPP, CAMP, RPT, CHAT (listed in `qa.config.json`)
**Browsers:** Chromium (primary), Edge (secondary)

---

## 1. Phases

| # | Phase | How | Output | Status |
|---|-------|-----|--------|--------|
| 0 | Environment setup | `/qa-init` | Folders, config, MCP | ✅ URL set; Playwright browser installed 2026-12-13; credentials in `.env` since 2026-12-15 |
| 1 | Read the requirements | main session | `01_Requirements\Requirements_List.xlsx` | ✅ 24 requirements (REQ-001 to REQ-024), derived from the org |
| 2 | Analyse the requirements | main session | `Open_Queries` sheet in Requirements_List.xlsx | 🟡 6 open queries (Q-01 to Q-06) waiting for answers |
| 3 | Create test cases | main session | `03_TestCases\TestCases_v1.xlsx` | ✅ v1, 95 TCs (86 + 9 from review); signed off by the user 2026-12-15 (Q-01 to Q-06 still open) |
| 4 | Review test cases | `tc-reviewer` agent | `04_Review\Review_TestCases_v1_2026-12-13.xlsx` | 🟡 Done 2026-12-13: 62 findings (20 Major, 33 Minor, 9 Suggestion). Major fixes applied 2026-12-13 (F-19 needs Q-03 answer). Minor/Suggestion open. Optional: re-run `tc-reviewer` on the changed/new rows |
| 5 | Run test cases | `test-executor` → `/qa-results` → `defect-triager` | Results in the workbook, screenshots, `05_Execution\defects.json` | 🟡 Full run in progress since 2026-12-15; resumed 2026-12-20; all modules done on 2026-12-21 except the login and logout group; corrected TCs re-run (TC_LEAD_025 now Pass); triage done 2026-12-21; 4 corrected TCs and TC_LEAD_024 re-run (4 Pass, TC_CHAT_002 Fail). See the run table below |
| 6 | Report | `/qa-report` (run automatically by `/qa-results` after every execution) | `06_Reports\Test_Execution_Report.*` (latest) + `06_Reports\history\<run_id>\` + log `06_Reports\history\index.html` | 🟡 13 of max 30 executions in the log (limit raised from 15 on 2026-12-20; on 2026-12-21 the user had the 5 oldest removed: run_smoke_2026-12-13, autorun_smoke_2026-12-13, run_lead1/lead2/nav_2026-12-15; their run files stay in `05_Execution\results`); latest is `run_rerun2_2026-12-21`. Final report after the full run |
| 7 | Automation | `/qa-automate` | `07_Automation\` (Playwright 1.66.0, JavaScript, Page Object Model) | 🟡 53 of 95 TCs automated; last regression 53/53 Pass (2026-12-20, 11.0 min). Details below |

**Automation details** (full description in `07_Automation\README.md`):
- **Automated (53):** TC_LGN_001; TC_NAV_001–005; TC_LEAD_001–009, 011–019, 021–023; TC_ACC_001–003, 005–008; TC_CON_001–007; TC_OPP_001–007, 009, 010; TC_CAMP_001, 002; TC_RPT_001. Each has "Automated: <spec>" in its Remarks. The Leads, Navigation, Accounts, Contacts and Opportunities scripts and TC_CAMP_002 were each proven to fail on a wrong expectation.
- **Keep manual (agreed):** TC_LGN_002, TC_LGN_006, TC_NAV_006, TC_NAV_007, TC_RPT_007, TC_RPT_008. TCs that are Fail or Blocked are not scripted until they pass manually.
- **Self-healing locators (2026-12-20):** `utils/healing.js`. If a primary locator finds nothing for up to 10 s, ordered fallbacks are tried; one is used only if it matches exactly one visible element. Only actions heal. Assertions, Delete, the login page, containers (form modal, list table) and disabled elements never do. Healed locators are listed in the console, the Playwright report and the recorded report: check that the page change is intended, then repair the locator in `pages/`.
  - Proven: all 53 pass on fallbacks only (`HEAL=drill`), a really broken locator healed and was reported, 13/13 offline tests pass (`npm.cmd run test:unit`).
  - `HEAL=audit` checks that every fallback still finds the same element; run it after each Salesforce release. `HEAL=off` switches healing off.
- **Login:** `global-setup.js` logs in from `.env` when the saved session has expired and clicks "Remind Me Later". If Salesforce asks for a code, run `npm.cmd run login` and the user types it. Never copy the session to or from the MCP browser: each login replaces the trust cookie.
- **Known issue:** TC_LEAD_022 timed out once on 2026-12-15 (Convert greyed out, cause unknown); it has passed since. No retry on purpose; triage it if it happens again.
- **Key Deals lag (found 2026-12-20 while scripting TC_OPP_010):** the Home card "Key Deals" keeps showing a stored list for about 30 seconds after an Opportunity is created, also when Home is opened again (5 of 5 tries). Added to OBS-02 on 2026-12-20. The script reopens Home for at most 90 seconds.
- TC_OPP_006 and TC_OPP_010 each add $25,000 to "Closed" on the Home chart in every run.
- **TC wording still to fix in the workbook:** NAV_001 (Help is an icon), LEAD_003 (summary text), LEAD_021 (Company QA_ConvCo_<ts>), RPT_001 (Lead Source is a default column), ACC_001 (opens by URL), SRCH_003 (Salesforce says "didn't find any matches", not "No results"), RPT_007 ("+ Component" is now "Add Widget" > "Chart or Table").

**Progress per module (workbook, 2026-12-21):**

| Module | Total | Pass | Fail | Blocked | Not Run | Automated |
|--------|-------|------|------|---------|---------|-----------|
| LGN | 7 | 1 | 0 | 0 | 6 | 1 |
| NAV | 8 | 6 | 2 | 0 | 0 | 5 |
| SRCH | 8 | 8 | 0 | 0 | 0 | 0 |
| LEAD | 25 | 23 | 1 | 1 | 0 | 21 |
| ACC | 11 | 10 | 0 | 1 | 0 | 7 |
| CON | 7 | 7 | 0 | 0 | 0 | 7 |
| OPP | 11 | 10 | 0 | 1 | 0 | 9 |
| CAMP | 7 | 2 | 0 | 5 | 0 | 2 |
| RPT | 8 | 8 | 0 | 0 | 0 | 1 |
| CHAT | 3 | 2 | 1 | 0 | 0 | 0 |
| **Total** | **95** | **77** | **4** | **8** | **6** | **53** |

**Runs so far** (run files in `05_Execution\results\`):

| Run | TCs | Result | Failures and triage |
|-----|-----|--------|---------------------|
| `run_smoke_2026-12-13` | 10 smoke TCs | 10 Pass | – |
| `autorun_smoke_2026-12-13` | 9 automated smoke TCs | 9 Pass | Not applied to the workbook |
| `run_lead1_2026-12-15` | TC_LEAD_002, 004–012 | 9 Pass, 1 Fail | TC_LEAD_010: product defect DEF-01 (TC also corrected) |
| `run_lead2_2026-12-15` | TC_LEAD_013–019, 022–025 | 9 Pass, 2 Fail | TC_LEAD_024, 025: test-case errors |
| `run_nav_2026-12-15` | TC_NAV_002–008 | 5 Pass, 2 Fail | TC_NAV_007, 008: requirement gaps |
| `autorun_smoke_2026-12-15_1955` | 10 automated smoke TCs | 10 Pass | Not applied to the workbook |
| `run_acc_2026-12-15` | TC_ACC_002–009, 011 | 6 Pass, 3 Fail | TC_ACC_004, 009, 011: not triaged yet |
| `run_con_2026-12-15` | TC_CON_002–007 | 6 Pass | – |
| `autorun_regression_2026-12-15_2046` | 32 automated TCs | 32 Pass | Not applied to the workbook |
| `run_opp_camp_2026-12-15` | TC_OPP_002–007, 009, 010, TC_CAMP_002 | 9 Pass | TC_OPP_011 not run |
| `autorun_regression_2026-12-16_1827` | 44 automated TCs | 44 Pass | Not applied to the workbook |
| `autorun_regression_2026-12-20_1254` | 44 automated TCs | 44 Pass | Not applied to the workbook; self-healing on, nothing needed healing |
| `autorun_regression_2026-12-20_1336` | 53 automated TCs | 53 Pass | Not applied to the workbook; nothing needed healing |
| `run_srch_2026-12-20` | TC_OPP_011, TC_SRCH_001–008 | 9 Pass | – (TC_OPP_011 toast re-checked by the main session; TC_SRCH_003 is a wording judgement) |
| `run_rpt_2026-12-20` | TC_RPT_002–008 | 7 Pass | – (TC_RPT_008: first Refresh click ignored, second worked; probably the once-a-minute refresh limit, re-check at the next run) |
| `run_chat_2026-12-21` | TC_CHAT_001–003 | 2 Pass, 1 Fail | TC_CHAT_002: no like count shown ("Liked" state and comment work); not triaged yet |
| `run_rerun_2026-12-21` | TC_LEAD_010, 024, 025, TC_NAV_007 (corrected TCs) | 1 Pass, 3 Fail | TC_LEAD_025 Pass. TC_LEAD_010: DEF-01 (17 digits changed; 18 nines become 1E18 and are refused). TC_LEAD_024: converted Lead's edit URL opens a Lead edit form. TC_NAV_007: goal save gave "internal error" twice. Triaged 2026-12-21: DEF-02, OBS-06 |
| `run_acc_2026-12-15` / `run_chat_2026-12-21` failures | TC_ACC_004, 009, 011, TC_CHAT_002 | Triaged 2026-12-21 | All four are test-case errors; corrections applied 2026-12-21 |
| `run_rerun2_2026-12-21` | TC_ACC_004, 009, 011, TC_LEAD_024, TC_CHAT_002 | 4 Pass, 1 Fail | TC_CHAT_002: first reload after Like showed 'Like' (later loads 'Liked'); needs a decision. TC_LEAD_024 passed (OBS-06 not seen) |

The audit and drill runs of 2026-12-20 are not in the log (they cannot be recorded).

**Defects and observations** (`05_Execution\defects.json`, all Open; next IDs DEF-03 and OBS-07):
- **DEF-01** (Minor): Lead Annual Revenue above about 9 quadrillion is changed on entry and can be saved changed (re-confirmed 2026-12-21).
- **DEF-02** (Major, 2026-12-21): once the Home goal has been cleared, no new goal can be saved ("internal error"). The server refuses to create a second goal record (`DUPLICATE_VALUE` on UserId; the existing record 0Jzbm000000habJCAQ has Value null since 2026-12-15). No workaround in the UI. Blocks TC_NAV_007.
- **OBS-06** (Minor, 2026-12-21): a converted Lead's edit URL once showed a Lead edit form; in 6 triage tries and the re-run of 2026-12-21 it redirected to the Contact edit form.
- **OBS-01** (Trivial): console toast "label" error when a Lead is saved.
- **OBS-02** (Minor): Home cards show a stored list: Recent Records lacks the record just viewed until a reload or the next Home visit; Key Deals lacks a new Opportunity for about 30 seconds, even when Home is reopened (added 2026-12-20).
- **OBS-03** (Minor): Edit Goal drops letters or reads k/m/b/t as multipliers without a message.
- **OBS-04** (Minor): after the Edit Goal error, Save can need a second click.
- **OBS-05** (Trivial): stylesheet console error on the Leads and Contacts Intelligence views.

**Gates:**
- Open requirement queries are answered before Phase 3 is finalised. The TCs were drafted first at the user's request.
- The user or lead signs off the test cases before Phase 5.
- Phase 5 starts with a smoke batch of 5–10 test cases, then the full suite.

---

## 2. Test-Case Workbook (`03_TestCases\TestCases_v1.xlsx`)

Sheets: **TestCases** (13 standard columns, dropdowns for Priority, Type and Status), **Summary** (COUNTIFS formulas by module, priority, type and status), **RTM** (requirement → TCs), **Info**.

| Module | Code | TCs | Requirements |
|--------|------|-----|--------------|
| Login & Session | LGN | 7 | REQ-001–003 |
| Navigation & Home | NAV | 8 | REQ-004–005 |
| Global Search | SRCH | 8 | REQ-006 |
| Leads | LEAD | 25 | REQ-007–012 |
| Accounts | ACC | 11 | REQ-013–014 |
| Contacts | CON | 7 | REQ-015–016 |
| Opportunities | OPP | 11 | REQ-017–019 |
| Campaigns | CAMP | 7 | REQ-020–021 |
| Reports & Dashboards | RPT | 8 | REQ-022–023 |
| Chatter | CHAT | 3 | REQ-024 |
| **Total** | | **95** | 24/24 covered |

Status (2026-12-21): Pass 77, Fail 4 (TC_LEAD_010 DEF-01; TC_NAV_007 DEF-02; TC_NAV_008 PO question; TC_CHAT_002 stale Like on first reload), Blocked 8 (TC_CAMP_003–007 Q-02; TC_LEAD_020 Q-06; TC_OPP_008 Q-05; TC_ACC_010 Q-06), Not Run 6 (LGN 002–007). **Do not regenerate this workbook.** Edit it in place; it holds the results.

**Major review fixes applied 2026-12-13:** 48 existing TCs edited in place (each has "Review fix F-xx" in Remarks; 18 have "Expected result assumed (Q-01)"); 9 new TCs merged (TC_LGN_007, TC_SRCH_005–008, TC_ACC_009–011, TC_LEAD_025); `qa.config.json` run_last = TC_LGN_006 → 002 → 003 → 004 → 005 → 007. Backups in `05_Execution\results\backups\` and `03_TestCases\backups\`. Still open: F-19 (Q-03, Marketing Cloud scope) needs an answer, not a TC change. Minor/Suggestion findings not applied. Nine optional extra TCs (F-29, 30, 55, 56, 57) are not written; the user has not decided.

**Smoke batch (revised, F-14):** TC_LGN_001 (manual) → TC_NAV_001 → TC_LEAD_001 → TC_LEAD_003 → TC_ACC_001 → TC_CON_001 → TC_OPP_001 → TC_CAMP_001 → TC_LEAD_021 (creates its own lead) → TC_RPT_001 (≥ 2 QA_ leads).

**Dependencies:** most TCs now create their own records in setup steps. Remaining cross-TC references: TC_LEAD_013/014/016 and TC_SRCH_007/008 → TC_LEAD_001; TC_NAV_008 → TC_LEAD_001 (run after LEAD); TC_LEAD_024 → TC_LEAD_021 (recorded URL); TC_OPP_010 → TC_OPP_006; TC_SRCH_005/006 → TC_CON_001/TC_OPP_001; TC_LGN_007, TC_ACC_010 → TC_ACC_001; TC_RPT_007/008 → TC_RPT_003. Run order: LGN_001 → LEAD → NAV → ACC → CON → OPP → CAMP (001/002 before Marketing User is enabled) → SRCH → RPT → CHAT → run_last group (LGN_006, 002–005, 007).

---

## 3. Org Facts (explored 2026-12-13)

- The org was essentially empty on 2026-12-13 (0 Opportunities, 0 Campaigns). It now holds many QA_ records from the manual, automated and triage runs, and every automated run adds more (there is no cleanup by design). What to do with them is undecided.
- Useful records: Lead QA_Lead_13121120 (`00Qbm000010noO9EAI`), Account QA_Acc_13121121B (`001bm00003T6VlIAAV`, TC_ACC_001), Contact QA_Con_13121123 (`003bm00002FLpYvAAL`), Opportunity QA_Opp_13121123 (`006bm00000dFaSvAAK`), converted-lead Account QA_Co_13121124. From the Reports run (2026-12-20): folder QA_Folder_20121536, report QA_LeadRpt_20121536 (`00Obm00000UHRs9EAH`), dashboard QA_Dash_20121536 (`01Zbm00000Buh8nEAB`), lead QA_RptLead_20121536. From Chatter (2026-12-21): post "QA Chatter post 21121550" with comment "QA comment 21121550".
- The Home quarterly goal was blank before testing and was restored to blank on 2026-12-15.
- **Required fields:**
  - Lead: Last Name, Company, Lead Status (default Open - Not Contacted)
  - Account: Account Name
  - Contact: Last Name
  - Opportunity: Name, Close Date, Stage
- Custom fields seen on the layouts (from the DE sample schema):
  - Lead: Product Interest, Current Generator(s), SIC Code, Primary, Number of Locations
  - Account: SLA, Customer Priority, Upsell Opportunity, Active
  - Opportunity: Order Number, Main Competitor(s), Delivery/Installation Status, Tracking Number
- **The test user is NOT a Marketing User.** The Campaigns tab has no "New" button, and `/Campaign/new` shows a privilege error. TC_CAMP_003 to TC_CAMP_007 are **Blocked** until Marketing User is enabled (Q-02).
- List-view actions: Leads (Change Status, Change Owner, Send Email, Assign Label); Accounts (Import); Opportunities and Campaigns (Analyze with Grid).
- No Marketing Cloud Engagement or Pardot apps were seen in the nav bar (Q-03).

---

## 4. Standards

**Test-case Excel columns:**
`TC_ID | Module | Req_ID | Scenario | Pre-conditions | Test Steps | Test Data | Expected Result | Priority | Type (+ve/-ve) | Actual Result | Status | Remarks`

- IDs: `REQ-001`, `TC_<MODULE>_001`, `DEF-01`, `OBS-01`
- Status: `Pass`, `Fail`, `Blocked`, `Not Run`
- Type: Positive, Negative, Boundary, Validation
- **Test data:** unique names `QA_<Object>_<ddMMHHmm>`. Emails go only to `@example.com` or a test inbox the team owns.
- Each defect records: steps to reproduce, expected vs. actual result, screenshot, severity.
- **Report after EVERY execution (agreed 2026-12-13):** after `/qa-results`, write `06_Reports\report_notes.json` for that run (qa-report skill step 2), then run `publish_run_report.py` from the qa-report skill (`%USERPROFILE%\.claude\skills\qa-report\scripts\`; `/qa-results` step 7 does this automatically). It builds the HTML, PDF and Excel reports, copies them with the run JSON and screenshots to `06_Reports\history\<run_id>\`, and updates the execution log `06_Reports\history\index.html` (+ `execution_log.json`). Only the last **30** executions are kept (15 until 2026-12-20); older ones are deleted automatically (`--keep N` to change).
- **Automated runs go in the same log, automatically (since 2026-12-15):** in `07_Automation` run `npm.cmd run record:smoke` or `record:regression`, or `node record.js --label=<name> --grep "..."`. It runs the tests, writes the run file and notes, and publishes. Plain `playwright test` runs are not logged, and `HEAL=audit` or `drill` runs are refused. Healed locators appear in the run file and in the report's recommendations. Format, if ever written by hand: `05_Execution\results\autorun_<scope>_<date>.json` (name starts `autorun_`, so `/qa-results` never applies it to the workbook; `screenshot: null`; `run.extra_dirs: ["07_Automation/playwright-report"]` to keep the Playwright report), write the notes, then run the publish script. First one: `autorun_smoke_2026-12-13` (9/9 Pass, 2.8 min).

---

## 5. Environment and Login

| Item | Status |
|------|--------|
| Node.js, Python, openpyxl | Installed |
| Playwright MCP browser (Chrome for Testing 160) | Installed 2026-12-13 (`npx @playwright/mcp install-browser chrome-for-testing`) |
| Playwright MCP | Working. The persistent profile keeps the login session, but it expires overnight (logged in again 2026-12-21 without a code) |
| Login | `ADMIN_USER` / `ADMIN_PASS` are in the git-ignored `.env` (since 2026-12-15). MCP browser: two pages (username, then password), then click "Remind Me Later" on the phone page; it may ask for a verification code at the next login. Automation logs in by itself (see phase 7) |
| Git | Git 2.56.1 and GitHub CLI 2.108 installed 2026-12-21. Repository pushed 2026-12-21 to the **private** GitHub repo `chaitanyacpi-dev/SFMC_QA` (branch `main`, first commit 63df12a, 78 files). Git-ignored: `.env`, `.auth/`, `node_modules`, `mcp_tmp`, backups, `05_Execution/screenshots/`, `06_Reports/history/` and `06_Reports/Test_Execution_Report.*` (user's choice: code, test cases and run results only). The user-level agents and skills (`%USERPROFILE%\.claude\`) are not in the repo. To push later changes: `git add -A`, `git commit -m "..."`, `git push` |

**Verification-code options (discussed 2026-12-13):**
1. Trusted IP range (Setup → Network Access)
2. Reuse the persistent profile or `storageState` in `.auth/`
3. TOTP secret in `.env` plus `otplib`
4. Salesforce CLI `sf org open --url-only` (frontdoor). Recommended for `/qa-automate`.

Option 2 is in use for the automated runs since 2026-12-15 (own trusted browser state in `07_Automation\.auth\`).

**Agent upgrade (2026-12-13):** all four agents were updated at user level.
- **test-executor** (runs on Sonnet; Haiku was tried on 2026-12-15 and dropped at the user's request: over 13 minutes without finishing TC_ACC_002):
  - keeps the Salesforce session: no clearing cookies, stops when the login page appears;
  - only touches QA_ records;
  - Lightning waits and small output;
  - records the data it creates in the run JSON.
- **SRS fallback** for the designer, reviewer and triager.
- **defect-triager:** more browser tools; writes `04_Review\triage_<run>.json`.
- **New skill `/qa-merge-tcs`** merges designer drafts (`03_TestCases\drafts\`) into the workbook in place.
- **`qa.config.json`:** the `session` text and the TC_LGN_001 note still describe a manual login (the credentials are in `.env` since 2026-12-15). `reset_between_tcs`, `session`, `run_last` (login/logout TCs) and `needs_manual_check` are set.
- **MCP `--output-dir`** is now `05_Execution\mcp_tmp`. This takes effect after you restart VS Code or reconnect MCP.

---

## 6. Open Queries (sheet `Open_Queries` in Requirements_List.xlsx)

- **Q-01** No SRS. Confirm the derived requirements or provide business requirements.
- **Q-02** Enable **Marketing User** on the test user so the Campaign TCs can run.
- **Q-03** Is Marketing Cloud Engagement / Account Engagement in scope? This org is CRM-only.
- **Q-04** Which test inbox may receive Send Email tests?
- **Q-05** Are there validation or duplicate rules beyond the defaults? This affects TC_OPP_008 and TC_CAMP_004.
- **Q-06** Is a second test user available for Change Owner tests (TC_LEAD_020, TC_ACC_010)?

**Product Owner questions from triage** (in the `04_Review\triage_run_*_2026-12-15.json` files, not yet in `Open_Queries`):
- DEF-01: is it acceptable, or should a lower maximum be enforced?
- Should duplicate leads be warned about or blocked? (adds to Q-05)
- Edit Goal: are the k/m/b/t shortcuts wanted without a confirmation, should other letters show an error, and may the goal be saved empty?
- Recent Records (and Key Deals, which lags in the same way): must a record just viewed be listed as soon as the user returns to Home? If yes, OBS-02 becomes a defect; if not, TC_NAV_008 gets a reload step. It stays Fail until then.
- TC_ACC_011 (adds to Q-05, 2026-12-21): should an Account that only has the same name as an existing one be flagged as a duplicate? Today the standard rule warns only when more fields match, and never blocks.
- DEF-01 (repeated 2026-12-21): what is the largest Annual Revenue the business needs on a Lead?

---

## 7. Pending Actions (User)

- [ ] Answer Q-01 to Q-06.
- [ ] Answer the Product Owner questions from triage (section 6).
- [x] Approve the TC corrections for TC_LEAD_010, 024, 025 and TC_NAV_007 (approved and applied 2026-12-15; re-run 2026-12-21: TC_LEAD_025 Pass, the others still Fail and in triage). The TC_NAV_008 correction is not applied: it waits for the Product Owner's answer on Recent Records.
- [ ] Enable Marketing User on the test user (Setup → Users → Edit → Marketing User). TC_CAMP_002 has run, so this can be done now; it unblocks TC_CAMP_003–007. Afterwards the TC_CAMP_001 and TC_CAMP_002 scripts need a second, non-marketing user.
- [x] Enter the verification code for the MCP browser (done 2026-12-20).
- [ ] Second test user (`STD_USER` / `STD_PASS` in `.env`) for TC_LEAD_020 and TC_ACC_010 (Q-06).
- [ ] Decide what to do with the leftover QA_ records.
- [ ] Decide whether to write the nine optional extra TCs (review findings F-29, 30, 55, 56, 57).
- [x] Sign off the TCs before execution (2026-12-15).
- [x] Verification-code approach for the automated runs (set up 2026-12-15).
- [ ] Consider changing the password (it was shared in chat), then update `ADMIN_PASS` in `.env`.

---

## 8. Token-Saving Workflow

- **One session per phase.** When a phase ends, update this file, then run `/clear`. Resume with "Read SESSION_STATUS.md and resume Phase N".
- **In a long session**, run `/compact keep TC IDs, open queries, defects`. Check usage with `/context` and `/cost`.
- **Keep the cache valid:** don't edit `CLAUDE.md`, this file or `.mcp.json`, and don't switch model or MCP servers, mid-session. Make those changes at the end of a phase.
- **MCP servers:** keep only **playwright** enabled. Disable claude-artifacts and Claude Docs with `/mcp`.
- **Browser runs:**
  - Run them through the `test-executor` agent, one module or smoke batch at a time, never all 95 at once.
  - Prefer extracting the text you need over full-page snapshots. Save snapshots to `05_Execution\screenshots\`.
  - Close the browser after a run.
- **Model:** use Sonnet for execution (set in the `test-executor` agent), `/qa-results` and `/qa-report`. Use Opus for test design, review and defect triage.
- **Requests:** name the exact TC IDs and file. Edit Excel in place with small scripts; never read whole workbooks into the chat.

---

## 9. How to Resume

In a new Claude Code session opened in this folder, say:

> "Read SESSION_STATUS.md and resume Phase 5: decide TC_CHAT_002, then run the login and logout group" (log in to the MCP browser first if needed).


**Claude: after finishing each phase, update the phase table in section 1 and the "Last updated" date.**
