// Offline tests of the cleanup rules (utils/cleanup-core.js). No Salesforce.
const { test, expect } = require('@playwright/test');
const { collectKeepRefs, planCleanup } = require('../../utils/cleanup-core');

const NOW = new Date('2026-12-22T12:00:00Z');
const OLD = '2026-12-10T10:00:00.000+0000';
const NEW = '2026-12-21T10:00:00.000+0000';
const ME = '005bm000000AAAAAAA';
const OTHER = '005bm000000BBBBBBB';
const rec = (Id, name, extra = {}) => ({ Id, Name: name, LastName: name, CreatedDate: OLD, CreatedById: ME, ...extra });
const noRefs = { ids: new Set(), names: new Set() };
const ids = (arr) => arr.map((r) => r.Id);
const keptReason = (plan, object, id) => plan.keep[object].find((k) => k.rec.Id === id)?.reason;

test('collects 15-char IDs and QA_ names from texts', () => {
  const refs = collectKeepRefs(['Lead QA_Lead_13121120 (`00Qbm000010noO9EAI`)', '{"name":"QA_Acc_13121121B"} 001bm00003T6VlI']);
  expect([...refs.ids].sort()).toEqual(['001bm00003T6VlI', '00Qbm000010noO9']);
  expect([...refs.names].sort()).toEqual(['QA_Acc_13121121B', 'QA_Lead_13121120']);
});

test('deletes old QA_ records of this user and keeps everything else', () => {
  const records = {
    Lead: [
      rec('00Q000000000001AAA', 'QA_Lead_01'),
      rec('00Q000000000002AAA', 'Smith'),
      rec('00Q000000000003AAA', 'QA_Lead_03', { CreatedById: OTHER }),
      rec('00Q000000000004AAA', 'QA_Lead_04', { CreatedDate: NEW }),
    ],
  };
  const plan = planCleanup(records, noRefs, { now: NOW, keepDays: 3, userId: ME });
  expect(ids(plan.delete.Lead)).toEqual(['00Q000000000001AAA']);
  expect(keptReason(plan, 'Lead', '00Q000000000002AAA')).toBe('name does not start with QA_');
  expect(keptReason(plan, 'Lead', '00Q000000000003AAA')).toBe('created by another user');
  expect(keptReason(plan, 'Lead', '00Q000000000004AAA')).toMatch(/last 3 day/);
});

test('keeps records referenced by ID (15 or 18 chars) or by name', () => {
  const records = { Opportunity: [rec('006000000000001AAA', 'QA_Opp_01'), rec('006000000000002AAA', 'QA_Opp_02'), rec('006000000000003AAA', 'QA_Opp_03')] };
  const refs = collectKeepRefs(['see 006000000000001 and QA_Opp_02']);
  const plan = planCleanup(records, refs, { now: NOW, userId: ME });
  expect(ids(plan.delete.Opportunity)).toEqual(['006000000000003AAA']);
});

test('never deletes an Account whose child is kept or unknown (delete would cascade)', () => {
  const records = {
    Contact: [rec('003000000000001AAA', 'QA_Con_01', { CreatedDate: NEW })],
    Opportunity: [],
    Account: [
      rec('001000000000001AAA', 'QA_Acc_01', { Contacts: { records: [{ Id: '003000000000001AAA' }] } }),
      rec('001000000000002AAA', 'QA_Acc_02', { Opportunities: { records: [{ Id: '006999999999999AAA' }] } }),
      rec('001000000000003AAA', 'QA_Acc_03', { Contacts: null, Opportunities: null }),
    ],
  };
  const plan = planCleanup(records, noRefs, { now: NOW, userId: ME });
  expect(ids(plan.delete.Account)).toEqual(['001000000000003AAA']);
  expect(keptReason(plan, 'Account', '001000000000001AAA')).toBe('has a Contact or Opportunity that is kept');
  expect(keptReason(plan, 'Account', '001000000000002AAA')).toMatch(/not a QA_ record/);
});

test('a kept converted Lead keeps its converted Account, Contact and Opportunity', () => {
  const records = {
    Lead: [rec('00Q000000000001AAA', 'QA_LeadConv_01', { IsConverted: true, ConvertedAccountId: '001000000000001AAA', ConvertedContactId: '003000000000001AAA', ConvertedOpportunityId: null })],
    Contact: [rec('003000000000001AAA', 'QA_ConvCon_01')],
    Account: [rec('001000000000001AAA', 'QA_ConvCo_01', { Contacts: { records: [{ Id: '003000000000001AAA' }] } })],
  };
  const plan = planCleanup(records, collectKeepRefs(['QA_LeadConv_01']), { now: NOW, userId: ME });
  expect(plan.delete.Lead).toEqual([]);
  expect(plan.delete.Contact).toEqual([]);
  expect(plan.delete.Account).toEqual([]);
});
