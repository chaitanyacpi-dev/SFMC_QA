// Loads the project-root .env (git-ignored). Variables that are already set win, e.g. in CI.
const fs = require('fs');
const path = require('path');

// QA_ENV_FILE: used by Jenkins, whose workspace has no .env.
const ENV_FILE = process.env.QA_ENV_FILE || path.join(__dirname, '..', '..', '.env');
if (fs.existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

const LOGIN_URL = process.env.AUT_URL || 'https://orgfarm-72bcd1bc89-dev-ed.develop.my.salesforce.com';

/** Login credentials. Never log or print them. */
function credentials() {
  const { ADMIN_USER: username, ADMIN_PASS: password } = process.env;
  if (!username || !password) throw new Error('Set ADMIN_USER and ADMIN_PASS in the project-root .env file.');
  return { username, password };
}

module.exports = { LOGIN_URL, credentials };
