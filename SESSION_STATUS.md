# SFMC QA – Session Status (Handoff)

**Last updated:** 2026-12-21 (TC_CHAT_002 Pass; the 3 failing TCs put on hold)

This file is loaded into every message, so it holds only the current state, open decisions, next steps and rules. Keep it under about 100 lines.
- **Live numbers** (progress per module, failing TCs with defect IDs, defects, recent runs): `/qa-status`.
- **Background** (application, org facts, standards, environment, automation details, run history with triage notes, open queries): `docs\PROJECT_REFERENCE.md`. Read only the section you need, and move detail there instead of adding it here.

## Current state
- **Phase 5, the full manual run, is in progress.** Every module has run except the login and logout group. On 2026-12-21 the workbook stood at **Pass 78, Fail 3, Blocked 8, Not Run 6** (95 TCs).
- **Fail (all 3 ON HOLD since 2026-12-21 at the user's request: no re-run or triage until the defect is fixed or the PO answers; status stays Fail; noted in Remarks):**
  - TC_LEAD_010: DEF-01.
  - TC_NAV_007: DEF-02, Major. The Home goal can't be saved after it was cleared; our 2026-12-15 clean-up caused it.
  - TC_NAV_008: waits for the PO's answer on Recent Records (OBS-02).
- **Blocked:** TC_CAMP_003–007 (Q-02, Marketing User), TC_LEAD_020 and TC_ACC_010 (Q-06, second user), TC_OPP_008 (Q-05).
- **Triage** of all failures so far is in `04_Review\triage_*.json`; the latest is `triage_full_2026-12-21.json`. Its 4 approved corrections are applied and re-run. TC_CHAT_002 was changed once more (second reload allowed, OBS-07) and passed on 2026-12-21.
- **Automation:** 53 of 95 TCs. The last regression passed 53/53 on 2026-12-20. Self-healing locators are on.
- **Jenkins CI:** installed 2026-12-25 on this PC, http://localhost:8080, job SFMC_QA. Use and rules: `jenkins\README.md`. Don't run a smoke or regression build during a manual run.
- **Reports:** 14 of at most 30 executions are in the log; the latest is `run_chat2_2026-12-21`.

## Waiting for the user
- **Open queries:**
  - Q-01: no SRS; confirm the derived requirements.
  - Q-02: enable Marketing User.
  - Q-03: is Marketing Cloud in scope?
  - Q-04: test inbox.
  - Q-05: extra validation or duplicate rules.
  - Q-06: second test user.
- **PO questions:**
  - DEF-01: the largest Annual Revenue needed.
  - Duplicate leads: warn or block?
  - Edit Goal: k/m/b/t shortcuts, letters, empty goal.
  - Must Recent Records and Key Deals update at once (TC_NAV_008)?
  - Should a name-only Account duplicate be flagged (TC_ACC_011)?
  - DEF-02: who fixes it?
- **Other decisions:**
  - enable Marketing User;
  - second user (`STD_USER`/`STD_PASS` in `.env`);
  - the 9 optional TCs (F-29, 30, 55, 56, 57);
  - change the password that was shared in chat.

## Next steps
1. **Last:** the run_last group TC_LGN_006, 002–005, 007. It logs out. TC_LGN_002 uses a wrong password once only. TC_LGN_007 needs the user to log in. Tell the user before starting.
2. TC_CAMP_003–007 once Marketing User is enabled. After that, the TC_CAMP_001/002 scripts need a non-marketing user.
3. **Automation candidates:**
   - TC_OPP_011, TC_SRCH_001–008 and TC_RPT_002–006 (RPT_007/008 stay manual);
   - TC_CHAT_001–003 (all pass now).
4. **TC wording fixes still to apply:** listed under "Automation details" in the reference.
5. Final report after the full run.

## Working rules
- **Each run:**
  1. `test-executor` (Sonnet; only one at a time, because the MCP browser is shared).
  2. Re-check doubtful results yourself, and note the finding with `annotate_run.py` (qa-results).
  3. `/qa-results`, dry run first.
  4. Write the report notes and publish; this is required for every execution.
  5. Give the user a short report per module.
  6. Add a row to "Run history" in the reference, and update this file.
- **Failures:**
  - `defect-triager` (Opus) writes `04_Review\triage_<run>.json` and `defects.json`.
  - Apply TC corrections with `/qa-apply-corrections`, and only after the user approves them.
- **MCP browser on the login page:** `/qa-mcp-login`. Credentials come from `.env` and are never echoed. If Salesforce asks for a code, the user types it.
- **Never:**
  - regenerate the workbook;
  - clear cookies or log out mid-run;
  - touch records that are not QA_;
  - copy a session between the MCP browser and the automation;
  - click "I Don't Want to Register My Phone";
  - use production.
- **Test data:**
  - Emails go only to `@example.com`.
  - Names follow `QA_<Object>_<ddMMHHmm>`.
  - Don't "restore" application settings after a test without checking it is safe (DEF-02).
  - Leftover QA_ records: `npm.cmd run cleanup` in `07_Automation` (dry run), then `cleanup:apply` (backs up, then deletes) with the user's OK. First run 2026-12-22: 256 deleted. To protect a record, add it to `test-data\cleanup-keep.json`.
- **Toolkit:**
  - The agents and the `qa-*` skills live in `C:\Users\Ziddo\Projects\qa-toolkit` (git; private GitHub repo `chaitanyacpi-dev/qa-toolkit`). `%USERPROFILE%\.claude` links to it.
  - Change them there, then commit and push; see its README.
- **Git:** this project is the private repo `chaitanyacpi-dev/SFMC_QA` (`main`). Commit and push only when the user asks.

## Phases
| # | Phase | Status |
|---|---|---|
| 0–1 | Setup, requirements | ✅ 24 requirements derived from the org (no SRS) |
| 2 | Analysis | 🟡 Q-01 to Q-06 open |
| 3 | Test cases | ✅ 95 TCs, signed off 2026-12-15 |
| 4 | Review | 🟡 Major fixes applied 2026-12-13; Minor/Suggestion findings open |
| 5 | Execution | 🟡 All modules except the login/logout group; triage up to date |
| 6 | Reports | 🟡 One per execution; final report after the full run |
| 7 | Automation | 🟡 53 of 95 TCs (`07_Automation\README.md`) |

## How to resume
> "Read SESSION_STATUS.md and resume Phase 5: run the login and logout group" (run `/qa-mcp-login` first if the MCP browser shows the login page).
