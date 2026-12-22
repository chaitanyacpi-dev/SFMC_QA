// Pure logic of cleanup.js: which QA_ records may be deleted. No Salesforce calls here (unit-tested offline).

/** Record-ID prefixes of the objects cleanup.js handles. */
const PREFIX = { Lead: '00Q', Account: '001', Contact: '003', Opportunity: '006' };
const ID_RE = /\b(?:00Q|001|003|006|00O|01Z)[A-Za-z0-9]{12}(?:[A-Za-z0-9]{3})?\b/g;
const NAME_RE = /QA_[A-Za-z0-9]+_[A-Za-z0-9_]+/g;

const id15 = (id) => String(id || '').slice(0, 15);

/** Record IDs (15-char) and QA_ names mentioned in the given texts (docs, defects, triage, run files, keep list). */
function collectKeepRefs(texts) {
  const ids = new Set();
  const names = new Set();
  for (const text of texts) {
    for (const m of String(text).match(ID_RE) || []) ids.add(id15(m));
    for (const m of String(text).match(NAME_RE) || []) names.add(m);
  }
  return { ids, names };
}

/** The QA_ field that must start with "QA_" for each object. */
function qaField(object, rec) {
  return object === 'Lead' || object === 'Contact' ? rec.LastName : rec.Name;
}

/**
 * Decide, for every record, delete or keep (with a reason).
 * records: { Lead: [...], Account: [...], Contact: [...], Opportunity: [...] } as returned by SOQL.
 * Account records may carry Contacts/Opportunities subquery results ({ records: [{ Id }] }).
 * Returns { delete: { <object>: [rec] }, keep: { <object>: [{ rec, reason }] } }.
 */
function planCleanup(records, refs, { now = new Date(), keepDays = 3, userId } = {}) {
  const cutoff = new Date(now.getTime() - keepDays * 24 * 3600 * 1000);
  const objects = ['Lead', 'Contact', 'Opportunity', 'Account'];
  const reason = new Map(); // id15 -> reason it is kept
  const byId = new Map(); // id15 -> { object, rec }

  for (const object of objects) {
    for (const rec of records[object] || []) {
      const id = id15(rec.Id);
      byId.set(id, { object, rec });
      const name = qaField(object, rec);
      const keep = (why) => { if (!reason.has(id)) reason.set(id, why); };
      // Hard guards: never delete anything that is not clearly ours.
      if (!id.startsWith(PREFIX[object])) keep('unexpected record type');
      if (typeof name !== 'string' || !name.startsWith('QA_')) keep('name does not start with QA_');
      if (userId && id15(rec.CreatedById) !== id15(userId)) keep('created by another user');
      // Referenced by the project, or too recent.
      if (refs.ids.has(id)) keep('ID referenced in project files');
      if (refs.names.has(rec.Name) || refs.names.has(name)) keep('name referenced in project files');
      if (new Date(rec.CreatedDate) > cutoff) keep(`created in the last ${keepDays} day(s)`);
    }
  }

  // A kept converted Lead keeps the records it was converted into.
  for (const rec of records.Lead || []) {
    if (!reason.has(id15(rec.Id)) || !rec.IsConverted) continue;
    for (const f of ['ConvertedAccountId', 'ConvertedContactId', 'ConvertedOpportunityId']) {
      const id = id15(rec[f]);
      if (id && byId.has(id) && !reason.has(id)) reason.set(id, 'created from a kept converted Lead');
    }
  }
  // Deleting an Account also deletes its Contacts and Opportunities: keep the Account if any child is kept
  // or is not one of our QA_ records at all.
  for (const rec of records.Account || []) {
    const id = id15(rec.Id);
    if (reason.has(id)) continue;
    const children = [...((rec.Contacts && rec.Contacts.records) || []), ...((rec.Opportunities && rec.Opportunities.records) || [])];
    const blocker = children.find((c) => !byId.has(id15(c.Id)) || reason.has(id15(c.Id)));
    if (blocker) reason.set(id, byId.has(id15(blocker.Id)) ? 'has a Contact or Opportunity that is kept' : 'has a Contact or Opportunity that is not a QA_ record of this user');
  }

  const plan = { delete: {}, keep: {} };
  for (const object of objects) {
    plan.delete[object] = [];
    plan.keep[object] = [];
    for (const rec of records[object] || []) {
      const why = reason.get(id15(rec.Id));
      if (why) plan.keep[object].push({ rec, reason: why });
      else plan.delete[object].push(rec);
    }
  }
  return plan;
}

module.exports = { collectKeepRefs, planCleanup, id15, PREFIX };
