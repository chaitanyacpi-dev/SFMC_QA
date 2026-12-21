# QA Agents Workflow

This is the end-to-end sequence of agents (🤖) and skills (⚡) for a manual-QA project.
They are installed at user level (`C:\Users\Ziddo\.claude\agents\` and `...\skills\`), so they work in any project folder.

---

## 1. Flow at a Glance

```
 PHASE 0        PHASE 1-2           PHASE 3            PHASE 4           GATE
┌──────────┐   ┌──────────────┐   ┌───────────────┐   ┌─────────────┐   ┌───────────┐
│⚡/qa-init │──►│ Main session │──►│🤖test-designer│──►│🤖tc-reviewer │──►│ Sign-off  │
│ setup    │   │ requirements │   │ one module at │   │ coverage,   │   │ by user / │
│          │   │ + queries    │   │ a time        │   │ gaps, RTM   │   │ lead      │
└──────────┘   └──────────────┘   └───────────────┘   └──────┬──────┘   └─────┬─────┘
                                          ▲  fix TCs          │                │
                                          └───────────────────┘                ▼
 PHASE 6 / AFTER                        PHASE 5  (smoke batch first, then full suite)
┌──────────────┐   ┌───────────┐   ┌────────────────┐   ┌─────────────┐   ┌────────────────┐
│⚡/qa-automate │◄──│⚡/qa-report│◄──│🤖defect-triager│◄──│⚡/qa-results │◄──│🤖test-executor │
│ regression   │   │ Excel/HTML│   │ Fail/Blocked   │   │ write run   │   │ runs TCs in    │
│ scripts      │   │ /PDF      │   │ → DEF records  │   │ into Excel  │   │ Playwright     │
└──────────────┘   └───────────┘   └────────────────┘   └─────────────┘   └────────────────┘
```

```mermaid
flowchart LR
    A[⚡ /qa-init<br/>Phase 0] --> B[Main session<br/>Phase 1-2<br/>Requirements + Queries]
    B --> C[🤖 test-designer<br/>Phase 3]
    C --> M[⚡ /qa-merge-tcs]
    M --> D[🤖 tc-reviewer<br/>Phase 4]
    D -- rework --> C
    D --> G{Sign-off}
    G --> E[🤖 test-executor<br/>Phase 5]
    E --> F[⚡ /qa-results]
    F --> T[🤖 defect-triager]
    T -- TC error / retest --> E
    T --> R[⚡ /qa-report<br/>Phase 6]
    R --> X[⚡ /qa-automate<br/>Regression]
```

---

## 2. Step by Step

| Step | Phase | Agent / Skill | Use it when | Input | Output |
|------|-------|---------------|-------------|-------|--------|
| 1 | 0 – Setup | ⚡ **/qa-init** | Starting QA for a new application | App name and URL | Folders `01`–`06`, `qa.config.json`, `CLAUDE.md`, `SESSION_STATUS.md`, `.mcp.json`, `.env` |
| 2 | 1 – Requirements | Main session (no agent) | You have an SRS, or need requirements taken from the app | SRS or app exploration | `01_Requirements\Requirements_List.xlsx` |
| 3 | 2 – Analysis | Main session (no agent) | Before designing test cases | Requirements list | Open queries (`Open_Queries` sheet / `02_Analysis\`) |
| 4 | 3 – Design | 🤖 **test-designer** | Creating or extending test cases, **one module per call** | Requirements (SRS optional), `qa.config.json` | `03_TestCases\drafts\new_tcs_<MODULE>.json` |
| 4a | 3 – Merge | ⚡ **/qa-merge-tcs** | After each test-designer run | Drafts JSON | Rows appended to `TestCases_v1.xlsx` **in place** (duplicate-ID check, backup, dropdowns and formulas extended) |
| 5 | 4 – Review | 🤖 **tc-reviewer** | Design is done, before sign-off | Test-case workbook, requirements | Review file in `04_Review\` (read-only: never edits the test cases) |
| 6 | Gate | User / lead | Review findings are fixed | Reviewed workbook | Signed-off test cases |
| 7 | 5 – Execution | 🤖 **test-executor** (Sonnet) | Running a smoke batch, a module, or the full suite (**one at a time**) | Signed-off test cases, logged-in browser | Run JSON in `05_Execution\results\` (results + `data` of the records created), one screenshot per test case. Keeps the login session; stops if the session expires |
| 8 | 5 – Results | ⚡ **/qa-results** | After every executor run | Run JSON | Actual Result, Status and Remarks written into the workbook **in place** |
| 9 | 5 – Triage | 🤖 **defect-triager** | A run has Fail or Blocked test cases | Failed/Blocked test cases, requirements, browser | `05_Execution\defects.json` (DEF-xx) + `04_Review\triage_<run>.json` (TC corrections, PO queries). Each is classified as a product defect, test-case error, requirements gap or environment/permission issue |
| 10 | 6 – Report | ⚡ **/qa-report** | Results and defects are final | Workbook, `defects.json`, config | `06_Reports\Test_Execution_Report` (.xlsx, .html, .pdf) |
| 11 | Regression | ⚡ **/qa-automate** | After test cases pass | Passed test cases | Playwright JS (Page Object Model) tests in `07_Automation\` |

---

## 3. Loops

- **tc-reviewer → test-designer:** review gaps or weak test cases → fix → review again.
- **defect-triager → test-executor:** a *test-case error* means fix the test case and rerun; an *environment issue* means fix the setup and rerun; a *product defect* means log it as DEF-xx and retest after the fix.
- **Smoke batch → full suite:** run 5–10 key test cases first. Continue only if the smoke batch is stable.

---

## 4. Rules

1. **Never regenerate** the test-case workbook. It holds the results, so always edit it in place.
2. Run **only against QA, staging, demo or Developer Edition** environments, never production.
3. **Only one test-executor at a time**, because the Playwright browser is shared.
4. Answer open queries **before** finalising the test cases, and get **sign-off before** execution.
5. Log in to the MCP browser by hand first, if MFA or a verification code is needed.
6. Update `SESSION_STATUS.md` after each phase, then run `/clear`. See the token-saving workflow there.

---

## 5. Example Prompts

| Step | Say |
|------|-----|
| Setup | `/qa-init` |
| Design | "Use test-designer to create test cases for the LEAD module" |
| Merge | `/qa-merge-tcs` |
| Review | "Run tc-reviewer on TestCases_v1.xlsx" |
| Smoke | "Use test-executor to run the smoke batch from SESSION_STATUS.md" |
| Results | `/qa-results` |
| Triage | "Run defect-triager on the failed and blocked TCs" |
| Report | `/qa-report` |
| Automate | `/qa-automate TC_LEAD_001, TC_ACC_001` |

---

## 6. Where This Project (SFMC_QA) Stands – 2026-12-13

| Step | Status |
|------|--------|
| /qa-init | ✅ Done |
| Requirements and queries | ✅ 24 requirements / 🟡 6 open queries |
| Test design | 🟡 86 test cases written in the main session (test-designer was not used) |
| **tc-reviewer** | ⬜ **Next** |
| Sign-off → executor → results → triage → report → automate | ⬜ |
