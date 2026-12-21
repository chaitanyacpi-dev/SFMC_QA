// Runs Playwright, then writes the run file and publishes the HTML/PDF/Excel report and the execution log.
//   node record.js --label=smoke --grep "@smoke"
// Everything except --label goes to "playwright test". Exit code: Playwright's own, or 2 if the tests
// passed but the report could not be published.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const PUBLISH = path.join(os.homedir(), '.claude', 'skills', 'qa-report', 'scripts', 'publish_run_report.py');

/** Report text built from the run file only: facts, no judgement. The report computes the workbook numbers. */
function buildNotes({ run, results }) {
  const failed = results.filter((r) => r.status === 'Fail');
  const passed = results.length - failed.length;
  const ids = failed.map((r) => r.tc_id).join(', ');
  const healed = results.filter((r) => r.healed.length);
  const gaps = [
    !run.complete && 'The run stopped before it finished, so some tests did not run.',
    run.skipped.length && `Skipped: ${run.skipped.join(', ')}.`,
  ].filter(Boolean);
  return {
    execution_date: run.date,
    tool: `${run.browser} · automated`,
    badge: `${run.scope.split(':')[0]}: ${passed} of ${results.length} passed${failed.length ? ` · ${failed.length} failed (not triaged)` : ''}`,
    summary: [
      `${run.id}: ${results.length} automated test cases ran, ${passed} passed and ${failed.length} failed.`,
      ...failed.map((r) => `${r.tc_id}: ${r.actual}`),
      ...gaps,
      healed.length && `Self-healing used a fallback locator in ${healed.map((r) => r.tc_id).join(', ')}.`,
      "The tables below show the test-case workbook, which automated runs do not change. This run's own results are in its run file and Playwright report.",
    ].filter(Boolean).join(' '),
    confidence: `Not assessed. This report was generated automatically and covers only the ${results.length} automated test cases in this run. It is not a release sign-off.`,
    deviations: 'Automated run: results were not written to the workbook. Screenshots are taken only for failed tests; other evidence links point to the manual runs.',
    recommendations: [
      failed.length && `Check ${ids} in the Playwright report and decide for each whether the app, the script or the test data is the cause.`,
      ...new Set(healed.flatMap((r) => r.healed.map((h) => `Repair this locator in 07_Automation/pages, after checking that the page change is intended: ${h}`))),
    ].filter(Boolean),
    risks: failed.map((r) => ({
      item: `${r.tc_id} failed in the automated run`,
      impact: 'Not known until it is triaged',
      action: 'Owner: QA – triage',
    })),
    footer: `Source: 05_Execution/results/${run.id}.json. The Playwright HTML report is in this run's history folder.`,
  };
}

function main() {
  const args = process.argv.slice(2);
  const label = (args.find((a) => a.startsWith('--label=')) || '--label=custom').slice('--label='.length);
  if (!/^[a-z0-9-]+$/i.test(label)) {
    console.error('--label may contain only letters, digits and hyphens.');
    return 1;
  }
  if (['drill', 'audit'].includes(process.env.HEAL)) {
    console.error(`HEAL=${process.env.HEAL} is for checking the locators and is not recorded. Use "playwright test".`);
    return 1;
  }
  const pointer = path.join(os.tmpdir(), `qa-run-${process.pid}.txt`);
  const tests = spawnSync(
    process.execPath,
    [require.resolve('@playwright/test/cli'), 'test', ...args.filter((a) => !a.startsWith('--label='))],
    { cwd: __dirname, stdio: 'inherit', env: { ...process.env, RUN_LABEL: label, RUN_RESULT_POINTER: pointer } },
  );
  const code = tests.status ?? 1;
  if (!fs.existsSync(pointer)) {
    console.error('No test case was executed, so nothing was added to the execution log.');
    return code || 1;
  }
  const runFile = fs.readFileSync(pointer, 'utf8');
  fs.unlinkSync(pointer);
  console.log(`\nRun file: ${runFile}`);

  const run = JSON.parse(fs.readFileSync(runFile, 'utf8'));
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'qa.config.json'), 'utf8').replace(/^﻿/, ''));
  fs.writeFileSync(path.join(ROOT, cfg.paths.report_dir, 'report_notes.json'), JSON.stringify(buildNotes(run), null, 2));
  const publish = spawnSync('python', [PUBLISH, ROOT, runFile], { stdio: 'inherit' });
  if (publish.status !== 0) {
    console.error(`The report was NOT published. Fix the cause, then run:\npython "${PUBLISH}" "${ROOT}" "${runFile}"`);
    return code || 2;
  }
  return code;
}

if (require.main === module) process.exitCode = main();
module.exports = { buildNotes };
