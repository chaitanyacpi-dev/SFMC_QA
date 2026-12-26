// .auth/state.json: saved state of the automation's own trusted browser (npm run login).
// Do not copy it to or from another browser: each login replaces the trust cookie, so shared copies go stale.
const fs = require('fs');
const path = require('path');

// SF_STORAGE_STATE: Jenkins uses this same file in place, not a copy.
const STORAGE_STATE = process.env.SF_STORAGE_STATE || path.join(__dirname, '..', '.auth', 'state.json');

/**
 * The saved state without its session cookies: logged out, but still a browser Salesforce recognises,
 * so it does not ask for a verification code. A brand-new browser is asked for one.
 */
function loggedOutState() {
  if (!fs.existsSync(STORAGE_STATE)) return { cookies: [], origins: [] };
  const { cookies } = JSON.parse(fs.readFileSync(STORAGE_STATE, 'utf8'));
  return { cookies: cookies.filter((c) => c.expires !== -1), origins: [] };
}

module.exports = { STORAGE_STATE, loggedOutState };
