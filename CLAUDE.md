# QA Project

This is a manual QA workflow project: requirements → test cases (Excel) → review → run with Playwright MCP → report.
Project settings (AUT, paths, columns, ID formats, modules, execution rules) are in `qa.config.json`. Agents and skills read them from there.
The current status, agreed standards and next steps are in the file imported below. Read it before doing anything, and update it after each phase.

Workflow tools (user level, from the qa-toolkit repo `C:\Users\Ziddo\Projects\qa-toolkit`): agents `test-designer`, `tc-reviewer`, `test-executor`, `defect-triager`; skills `/qa-merge-tcs`, `/qa-results`, `/qa-report`, `/qa-apply-corrections`, `/qa-status`, `/qa-mcp-login`, `/qa-automate`.
Background that is not needed every turn is in `docs/PROJECT_REFERENCE.md` (read on demand); live numbers come from `/qa-status`.
Rules: never regenerate the test-case workbook (it holds results); edit it in place. Run only against QA/staging/demo, never production.

@SESSION_STATUS.md
