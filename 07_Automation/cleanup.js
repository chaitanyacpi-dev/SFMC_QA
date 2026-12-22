// Deletes leftover QA_ test records (Leads, Contacts, Opportunities, Accounts) from the test org through the
// REST API, using the automation's own saved session (.auth/state.json). DRY RUN unless --apply is given.
//
//   node cleanup.js                  dry run: lists what would be deleted and kept, deletes nothing
//   node cleanup.js --apply          deletes, and writes a log to 05_Execution/cleanup/
//   options: --keep-days=N (default 3)  --list (print every record)  --max=N (default 2000)
//
// Never deletes: records whose name does not start with QA_, records created by another user, records
// referenced in the project files (docs, status, defects, triage, manual run files, test-data/cleanup-keep.json),
// records created in the last N days, or Accounts whose children are kept. Refuses to run outside a
// Developer Edition or sandbox org. Deleted records stay in the Recycle Bin for 15 days.
const fs = require('fs');
const path = require('path');
const { LOGIN_URL } = require('./utils/env');
const { STORAGE_STATE } = require('./utils/session');
const { collectKeepRefs, planCleanup } = require('./utils/cleanup-core');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const a = args.find((x) => x.startsWith(`--${name}=`));
  return a ? a.split('=')[1] : dflt;
};
const APPLY = args.includes('--apply');
const LIST = args.includes('--list');
const KEEP_DAYS = Number(opt('keep-days', 3));
const MAX = Number(opt('max', 2000));
if (!Number.isFinite(KEEP_DAYS) || KEEP_DAYS < 0) throw new Error('--keep-days must be a number >= 0');

const HOST = new URL(LOGIN_URL).host; // the my.salesforce.com host; its sid cookie works for the REST API

function sessionId() {
  if (!fs.existsSync(STORAGE_STATE)) return null;
  const { cookies } = JSON.parse(fs.readFileSync(STORAGE_STATE, 'utf8'));
  const c = cookies.find((x) => x.name === 'sid' && x.domain === HOST);
  return c ? c.value : null;
}

async function refreshSession() {
  console.log('Saved session expired: logging in again (global-setup).');
  const setup = require('./global-setup.js');
  const config = require('./playwright.config.js');
  await setup({ projects: [{ use: { baseURL: config.use.baseURL, storageState: STORAGE_STATE } }] });
}

let SID = null;
let API = null;
async function call(method, p, retry = true) {
  const res = await fetch(`https://${HOST}${p}`, { method, headers: { Authorization: `Bearer ${SID}`, Accept: 'application/json' } });
  if (res.status === 401 && retry) {
    await refreshSession();
    SID = sessionId();
    return call(method, p, false);
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${method} ${p.split('?')[0]} -> ${res.status} ${JSON.stringify(body).slice(0, 300)}`);
  return body;
}

async function query(soql) {
  let page = await call('GET', `${API}/query?q=${encodeURIComponent(soql)}`);
  const out = [...page.records];
  while (page.nextRecordsUrl) {
    page = await call('GET', page.nextRecordsUrl);
    out.push(...page.records);
  }
  return out;
}

function projectTexts() {
  const files = [
    path.join(ROOT, 'SESSION_STATUS.md'),
    path.join(ROOT, 'docs', 'PROJECT_REFERENCE.md'),
    path.join(ROOT, '05_Execution', 'defects.json'),
    path.join(__dirname, 'test-data', 'cleanup-keep.json'),
  ];
  const dirFiles = (dir, re) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => re.test(f)).map((f) => path.join(dir, f)) : []);
  files.push(...dirFiles(path.join(ROOT, '04_Review'), /\.json$/));
  files.push(...dirFiles(path.join(ROOT, '05_Execution', 'results'), /^run_.*\.json$/)); // manual runs only
  return files.filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f, 'utf8'));
}

async function storageMB() {
  const l = await call('GET', `${API}/limits`);
  return { max: l.DataStorageMB.Max, remaining: l.DataStorageMB.Remaining };
}

async function main() {
  SID = sessionId();
  if (!SID) {
    await refreshSession();
    SID = sessionId();
  }
  if (!SID) throw new Error('No session: run npm.cmd run login first.');

  const versions = await call('GET', '/services/data/');
  const latest = versions.map((v) => Number(v.version)).filter(Number.isFinite).sort((a, b) => a - b).pop();
  API = `/services/data/v${latest.toFixed(1)}`;

  // Guard: test orgs only.
  const [org] = await query('SELECT OrganizationType, IsSandbox FROM Organization');
  if (!(org.IsSandbox || org.OrganizationType === 'Developer Edition')) {
    throw new Error(`Refusing to run: the org is "${org.OrganizationType}" and not a sandbox.`);
  }
  const me = await call('GET', `${API}/chatter/users/me`);

  const q = "LIKE 'QA\\_%'";
  const by = `AND CreatedById = '${me.id}'`;
  const records = {
    Lead: await query(`SELECT Id, Name, LastName, CreatedDate, CreatedById, IsConverted, ConvertedAccountId, ConvertedContactId, ConvertedOpportunityId FROM Lead WHERE LastName ${q} ${by}`),
    Contact: await query(`SELECT Id, Name, LastName, AccountId, CreatedDate, CreatedById FROM Contact WHERE LastName ${q} ${by}`),
    Opportunity: await query(`SELECT Id, Name, AccountId, CreatedDate, CreatedById FROM Opportunity WHERE Name ${q} ${by}`),
    Account: await query(`SELECT Id, Name, CreatedDate, CreatedById, (SELECT Id FROM Contacts), (SELECT Id FROM Opportunities) FROM Account WHERE Name ${q} ${by}`),
  };

  const refs = collectKeepRefs(projectTexts());
  const plan = planCleanup(records, refs, { keepDays: KEEP_DAYS, userId: me.id });
  const total = Object.values(plan.delete).reduce((n, a) => n + a.length, 0);
  const before = await storageMB();

  console.log(`\n${APPLY ? 'APPLY' : 'DRY RUN'}: org ${org.OrganizationType}${org.IsSandbox ? ' (sandbox)' : ''}, data storage ${before.max - before.remaining} of ${before.max} MB used`);
  console.log(`Keeping records referenced in project files (${refs.ids.size} IDs, ${refs.names.size} names) and created in the last ${KEEP_DAYS} day(s).\n`);
  console.log('Object        Delete  Keep');
  for (const o of ['Lead', 'Contact', 'Opportunity', 'Account']) {
    console.log(`${o.padEnd(13)} ${String(plan.delete[o].length).padStart(6)}  ${String(plan.keep[o].length).padStart(4)}`);
  }
  const reasons = {};
  for (const o in plan.keep) for (const k of plan.keep[o]) reasons[k.reason] = (reasons[k.reason] || 0) + 1;
  console.log('\nKept because:');
  for (const [r, n] of Object.entries(reasons)) console.log(`  ${String(n).padStart(4)}  ${r}`);
  if (LIST) {
    for (const o in plan.delete) for (const r of plan.delete[o]) console.log(`  delete ${o.padEnd(11)} ${r.Name}  (${r.CreatedDate.slice(0, 10)})`);
    for (const o in plan.keep) for (const k of plan.keep[o]) console.log(`  keep   ${o.padEnd(11)} ${k.rec.Name}  (${k.reason})`);
  }

  if (!APPLY) {
    console.log(`\nDry run: nothing was deleted. ${total} record(s) would be deleted. Run with --apply to delete them.`);
    return;
  }
  if (total > MAX) throw new Error(`Refusing: ${total} records to delete is more than --max=${MAX}.`);
  if (total === 0) return console.log('\nNothing to delete.');

  const runAt = new Date().toISOString();
  const stamp = runAt.slice(0, 16).replace(/[-:]/g, '').replace('T', '_');
  const dir = path.join(ROOT, '05_Execution', 'cleanup');
  const backupDir = path.join(dir, 'backups'); // git-ignored (**/backups/): holds full record data
  fs.mkdirSync(backupDir, { recursive: true });

  // 1. Backup: every field of every record to be deleted. No delete unless the backup is complete.
  const backup = { taken_at: runAt, org_type: org.OrganizationType, api: API, records: {} };
  for (const o of ['Opportunity', 'Contact', 'Lead', 'Account']) {
    const idList = plan.delete[o].map((r) => r.Id);
    backup.records[o] = [];
    for (let i = 0; i < idList.length; i += 200) {
      const chunk = idList.slice(i, i + 200).map((id) => `'${id}'`).join(',');
      backup.records[o].push(...(await query(`SELECT FIELDS(ALL) FROM ${o} WHERE Id IN (${chunk}) LIMIT 200`)));
    }
    if (backup.records[o].length !== idList.length) {
      throw new Error(`Backup incomplete for ${o}: ${backup.records[o].length} of ${idList.length}. Nothing was deleted.`);
    }
  }
  const backupFile = path.join(backupDir, `cleanup_backup_${stamp}.json`);
  fs.writeFileSync(backupFile, JSON.stringify(backup, null, 2));
  const check = JSON.parse(fs.readFileSync(backupFile, 'utf8'));
  const backedUp = Object.values(check.records).reduce((n, a) => n + a.length, 0);
  if (backedUp !== total) throw new Error(`Backup file has ${backedUp} of ${total} records. Nothing was deleted.`);
  console.log(`\nBackup: ${backedUp} records with all fields -> ${path.relative(ROOT, backupFile)}`);

  // 2. Delete, children first (an Account delete would cascade anyway). The log is written even if this fails.
  const log = { run_at: runAt, keep_days: KEEP_DAYS, backup: path.relative(ROOT, backupFile), storage_before_mb: before, deleted: [], errors: [] };
  const file = path.join(dir, `cleanup_${stamp}.json`);
  try {
    for (const o of ['Opportunity', 'Contact', 'Lead', 'Account']) {
      const recs = plan.delete[o];
      for (let i = 0; i < recs.length; i += 200) {
        const chunk = recs.slice(i, i + 200);
        const res = await call('DELETE', `${API}/composite/sobjects?allOrNone=false&ids=${chunk.map((r) => r.Id).join(',')}`);
        res.forEach((r, j) => {
          const rec = chunk[j];
          const entry = { object: o, id: rec.Id, name: rec.Name, created: rec.CreatedDate };
          if (r.success) log.deleted.push(entry);
          else if ((r.errors || []).some((e) => e.statusCode === 'ENTITY_IS_DELETED')) log.deleted.push({ ...entry, note: 'already deleted with its Account' });
          else log.errors.push({ ...entry, errors: (r.errors || []).map((e) => `${e.statusCode}: ${e.message}`) });
        });
      }
      console.log(`Deleted ${o}: ${log.deleted.filter((d) => d.object === o).length}`);
    }
    log.storage_after_mb = await storageMB();
  } finally {
    fs.writeFileSync(file, JSON.stringify(log, null, 2));
  }
  console.log(`\nDeleted ${log.deleted.length}, failed ${log.errors.length}. Log: ${path.relative(ROOT, file)}`);
  for (const e of log.errors.slice(0, 10)) console.log(`  failed ${e.object} ${e.name}: ${e.errors.join('; ')}`);
  console.log('Deleted records stay in the Recycle Bin for 15 days (restore there if needed).');
}

main().catch((e) => {
  console.error(`Cleanup failed: ${e.message}`);
  process.exit(1);
});

