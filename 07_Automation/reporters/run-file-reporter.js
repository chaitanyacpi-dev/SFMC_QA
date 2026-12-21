const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const TC_ID = /\bTC_[A-Z]+_\d{3}\b/;

const pad = (n) => String(n).padStart(2, '0');
const seconds = (ms) => `${(ms / 1000).toFixed(1)}s`;

/** First line of an error, without colour codes and without the login password. */
function cleanError(error) {
  let text = String(error?.message ?? error?.value ?? 'no error message').replace(/\u001b\[[0-9;]*m/g, '');
  if (process.env.ADMIN_PASS) text = text.split(process.env.ADMIN_PASS).join('***');
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  // "Expected"/"Received" say more than the first line alone.
  return [lines[0], ...lines.slice(1).filter((l) => /^(Expected|Received)\b/.test(l))].join(' ').slice(0, 600);
}

/** Title of the deepest test.step that failed. */
function failedStep(steps) {
  for (const step of steps) {
    if (!step.error) continue;
    const inner = failedStep(step.steps);
    if (inner) return inner;
    if (step.category === 'test.step') return step.title;
  }
  return null;
}

function browserName(project) {
  const { channel, browserName: name, defaultBrowserType } = project.use;
  if (channel === 'msedge') return 'Edge';
  const n = name || defaultBrowserType || 'chromium';
  return n[0].toUpperCase() + n.slice(1);
}

/**
 * Writes the project's run file (05_Execution/results/autorun_<label>_<date>_<time>.json).
 * Active only under record.js, which sets RUN_LABEL and RUN_RESULT_POINTER and then publishes the report.
 */
class RunFileReporter {
  constructor() {
    this.tests = new Map();
  }

  printsToStdio() {
    return false;
  }

  onBegin(config) {
    this.config = config;
  }

  onTestEnd(test) {
    this.tests.set(test.id, test);
  }

  onEnd(result) {
    if (!process.env.RUN_LABEL) return;
    const byTc = new Map();
    const skipped = [];
    const withoutId = [];
    const browsers = new Set();
    for (const test of this.tests.values()) {
      const tc = test.title.match(TC_ID)?.[0];
      const last = test.results[test.results.length - 1];
      if (!tc) {
        withoutId.push(test.title);
      } else if (!last || last.status === 'skipped' || last.status === 'interrupted') {
        skipped.push(tc);
      } else {
        browsers.add(browserName(test.parent.project()));
        if (!byTc.has(tc)) byTc.set(tc, []);
        byTc.get(tc).push({ test, last });
      }
    }

    const results = [...byTc].sort(([a], [b]) => a.localeCompare(b)).map(([tc, runs]) => {
      // A TC that ran more than once (browsers, --repeat-each) passes only if every run passed.
      const failed = runs.find(({ test }) => !test.ok());
      const { test, last } = failed || runs[0];
      const flaky = runs.some((r) => r.test.outcome() === 'flaky');
      const spec = path.relative(ROOT, test.location.file).replace(/\\/g, '/');
      const step = failed && failedStep(last.steps);
      const healed = [...new Set(runs.flatMap((r) => r.test.annotations).filter((a) => a.type === 'healed').map((a) => a.description))];
      const shot = failed && last.attachments.find((a) => a.name === 'screenshot' && a.path);
      return {
        tc_id: tc,
        status: failed ? 'Fail' : 'Pass',
        actual: failed
          ? `Automated test failed (${seconds(last.duration)})${step ? ` at step "${step}"` : ''}: ${cleanError(last.error)}`
          : `Automated test passed (${seconds(last.duration)}): ${test.title.replace(TC_ID, '').replace(/^[\s–-]+/, '')}.`,
        remarks: [spec, runs.length > 1 && `${runs.length} runs, ${runs.filter((r) => r.test.ok()).length} passed`, flaky && 'passed only on retry',
          healed.length && `self-healed: ${healed.join('; ')}`]
          .filter(Boolean).join(' | '),
        healed,
        screenshot: shot ? path.relative(ROOT, shot.path).replace(/\\/g, '/') : null,
      };
    });
    if (!results.length) return; // e.g. login failed in global-setup: nothing was executed

    const d = new Date();
    const date = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const id = `autorun_${process.env.RUN_LABEL}_${date}_${pad(d.getHours())}${pad(d.getMinutes())}`;
    const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'qa.config.json'), 'utf8').replace(/^﻿/, ''));
    const run = {
      run: {
        id,
        date,
        env: cfg.aut.environment,
        build: cfg.aut.build,
        browser: `${[...browsers].join(', ')} (Playwright ${this.config.version})`,
        tool: 'Playwright Test (automated)',
        executed_by: 'Playwright automation suite 07_Automation',
        scope: `Automated ${process.env.RUN_LABEL} run: ${results.length} TCs, ${this.config.workers} worker(s), ${(result.duration / 60000).toFixed(1)} min`,
        extra_dirs: ['07_Automation/playwright-report'],
        complete: result.status === 'passed' || result.status === 'failed',
        skipped,
        tests_without_tc_id: withoutId,
      },
      results,
      // Every record a test creates carries the test's timestamp suffix (fixtures: data.ts).
      data: [...this.tests.values()].flatMap((test) =>
        test.annotations.filter((a) => a.type === 'qa-data').map((a) => ({
          tc_id: test.title.match(TC_ID)?.[0] ?? test.title,
          object: 'Any',
          name: `QA_*_${a.description} (names this test used; a record may not have been saved)`,
          id_or_url: '',
          deleted: false,
        }))),
    };
    const file = path.join(ROOT, cfg.paths.results_dir, `${id}.json`);
    fs.writeFileSync(file, JSON.stringify(run, null, 1));
    if (process.env.RUN_RESULT_POINTER) fs.writeFileSync(process.env.RUN_RESULT_POINTER, file);
  }
}

module.exports = RunFileReporter;
