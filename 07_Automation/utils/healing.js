const { test } = require('@playwright/test');

/**
 * Self-healing locators.
 *
 *   this.newButton = heal('button "New"', primary, fallback1, fallback2);
 *
 * heal() returns the primary locator itself. Only its ACTIONS heal: when the primary finds nothing visible for
 * a while, the first fallback that matches exactly one visible element is used, and the test is annotated
 * ("healed"). The action itself runs once only.
 *
 * Not healed, on purpose:
 *  - assertions (expect), isVisible() and count(): healing must never turn a product defect into a pass;
 *  - an element that is found but disabled or covered: that is how the application behaves, not a locator problem.
 * Do not use heal() for Delete, for the login page, or for an element a test expects to be absent.
 *
 * Environment variable HEAL:
 *   off    primaries only
 *   audit  primaries only, and check that every fallback still finds the same element
 *   drill  behave as if every primary were broken, to prove that the fallbacks work
 */
const GRACE = 10_000; // how long the primary may take before the fallbacks are tried
const GRACE_KNOWN = 1_000; // the same, once this locator has already healed in this run
const ACTION_TIMEOUT = 20_000;

// Position of the options argument of each healed action.
const ACTIONS = { click: 0, fill: 1, press: 1, pressSequentially: 1, selectOption: 1 };

const mode = () => process.env.HEAL || 'on';
const healedNames = new Set();
const targets = new WeakMap();

function annotate(type, description) {
  let info;
  try {
    info = test.info();
  } catch {
    return; // not inside a test
  }
  if (!info.annotations.some((a) => a.type === type && a.description === description)) {
    info.annotations.push({ type, description });
  }
}

function defaultTimeout() {
  try {
    return test.info().project.use.actionTimeout || ACTION_TIMEOUT;
  } catch {
    return ACTION_TIMEOUT;
  }
}

/** The first fallback that matches exactly one visible element. Several matches are a guess, so they are refused. */
async function findFallback({ primary, fallbacks }) {
  for (const fallback of fallbacks) {
    const visible = fallback.filter({ visible: true });
    if ((await visible.count()) !== 1) continue;
    // The page may just have finished loading: the primary still has priority.
    if (mode() !== 'drill' && (await primary.first().isVisible())) return null;
    return { visible, description: fallback.toString() };
  }
  return null;
}

function useFallback(target, { visible, description }) {
  target.healed = visible;
  healedNames.add(target.name);
  annotate('healed', `${target.name}: primary ${target.primary} not found, used ${description}`);
  return visible;
}

/** The locator to act on: the primary, or a fallback when the primary stays missing. */
async function resolve(target, timeout) {
  const { name, primary } = target;
  if (mode() === 'off') return primary;
  const deadline = Date.now() + timeout;
  if (mode() !== 'drill') {
    const grace = mode() === 'audit' ? timeout : Math.min(healedNames.has(name) ? GRACE_KNOWN : GRACE, timeout / 2);
    // waitFor, not isVisible: it also runs the page's locator handlers (the "Similar Records Exist" alert).
    const found = await primary.first().waitFor({ state: 'visible', timeout: grace }).then(() => true, () => false);
    if (found && mode() === 'audit') await audit(target);
    if (found || mode() === 'audit') return primary;
  }
  while (Date.now() < deadline) {
    const fallback = await findFallback(target);
    if (fallback) return useFallback(target, fallback);
    if (mode() === 'drill') await new Promise((r) => setTimeout(r, 250));
    else if (await primary.first().waitFor({ state: 'visible', timeout: 500 }).then(() => true, () => false)) return primary;
  }
  target.exhausted = timeout;
  return primary;
}

/** Check every fallback against the element the primary finds. */
async function audit({ name, primary, fallbacks }) {
  const element = await primary.first().elementHandle({ timeout: 5_000 }).catch(() => null);
  if (!element) return;
  for (const fallback of fallbacks) {
    const visible = fallback.filter({ visible: true });
    let problem;
    try {
      const count = await visible.count();
      if (count !== 1) problem = `${count} matches`;
      else if (!(await visible.evaluate((a, b) => a === b || a.contains(b) || b.contains(a), element, { timeout: 5_000 }))) problem = 'finds another element';
    } catch (e) {
      problem = e.message.split('\n')[0];
    }
    if (problem) {
      const html = await element.evaluate((el) => /** @type {Element} */ (el.cloneNode(false)).outerHTML.slice(0, 400)).catch(() => '');
      annotate('heal-audit', `BAD ${name}: ${fallback}: ${problem}. Element: ${html}`);
    } else {
      annotate('heal-audit', `ok ${name}: ${fallback}`);
    }
  }
}

/** Report the failure at the page object's line, with the time that was really waited. */
function tidyError(error, target) {
  if (!(error instanceof Error)) return error;
  let stack = (error.stack || '').split('\n').filter((line) => !line.includes(__filename)).join('\n');
  if (target.exhausted) {
    const before = error.message;
    error.message = `${before.replace(/Timeout \d+ms exceeded/, `Timeout ${target.exhausted}ms exceeded`)}\nSelf-healing: none of the ${target.fallbacks.length} fallback locator(s) of ${target.name} matched exactly one visible element.\n`;
    stack = stack.replace(before, () => error.message);
  }
  error.stack = stack;
  return error;
}

/**
 * @param {string} name  how the element is called in the reports
 * @param {import('@playwright/test').Locator} primary
 * @param {...import('@playwright/test').Locator} fallbacks  best one first; without .first()
 */
function heal(name, primary, ...fallbacks) {
  const native = { waitFor: primary.waitFor };
  const target = { name, primary, fallbacks, native, healed: null, exhausted: 0 };
  for (const [action, optionsAt] of Object.entries(ACTIONS)) {
    native[action] = primary[action];
    primary[action] = async (...args) => {
      const locator = await resolve(target, args[optionsAt]?.timeout || defaultTimeout());
      // Nothing matched: fail through the primary, so that the error is Playwright's own.
      if (target.exhausted) args[optionsAt] = { ...args[optionsAt], timeout: 500 };
      try {
        return await native[action].apply(locator, args);
      } catch (e) {
        throw tidyError(e, target);
      } finally {
        target.exhausted = 0;
      }
    };
  }
  primary.waitFor = async (options = {}) => {
    const { state = 'visible' } = options;
    if (state !== 'visible') {
      // "hidden" is about the element that was used: a broken primary would count as hidden at once.
      return native.waitFor.call(target.healed || primary, options);
    }
    const locator = await resolve(target, options.timeout || defaultTimeout());
    try {
      return await native.waitFor.call(locator, target.exhausted ? { ...options, timeout: 500 } : options);
    } catch (e) {
      throw tidyError(e, target);
    } finally {
      target.exhausted = 0;
    }
  };
  targets.set(primary, target);
  return primary;
}

/**
 * For an element that is not always there (an optional tab or button): the locator that finds it right now,
 * or null. Does not wait.
 */
async function findNow(locator) {
  const target = targets.get(locator);
  if (mode() !== 'drill' && (await locator.first().isVisible())) {
    if (mode() === 'audit') await audit(target);
    return locator;
  }
  if (mode() === 'off' || mode() === 'audit') return null;
  const fallback = await findFallback(target);
  if (fallback) return useFallback(target, fallback);
  // findFallback also gives up when the primary has just appeared.
  return mode() !== 'drill' && (await locator.first().isVisible()) ? locator : null;
}

// ---- standard fallbacks for Lightning elements. `scope` is the page, the modal or a dialog. ----

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Exactly this text; a required field's label starts with "*". */
const exactText = (text) => new RegExp(`^\\s*\\*?\\s*${escapeRegExp(text)}\\s*$`);

const FIELD_HOSTS = 'lightning-input, lightning-textarea, lightning-datepicker, lightning-combobox, lightning-picklist, lightning-grouped-combobox, lightning-lookup';

const fallbacksFor = {
  /** @param {string} [apiName] value of the name attribute, when it differs from the text */
  button: (scope, name, apiName = name) => [
    scope.locator(`button[name="${apiName}"], a[title="${name}"], button[title="${name}"]`),
    ...fallbacksFor.plainButton(scope, name),
  ],
  /** A button without name and title (the Aura dialogs): by its text only. */
  plainButton: (scope, name) => [scope.locator('button, a[role="button"]').filter({ hasText: exactText(name) })],
  /** Text, number or date box. @param {string} [apiName] the input's name attribute */
  field: (page, scope, label, apiName) => [
    ...(apiName ? [scope.locator(`input[name="${apiName}"], textarea[name="${apiName}"]`)] : []),
    scope.locator(FIELD_HOSTS).filter({ has: page.locator('label').filter({ hasText: exactText(label) }) }).locator('input, textarea'),
  ],
  combobox: (page, scope, label) => [
    scope.locator(FIELD_HOSTS).filter({ has: page.locator('label').filter({ hasText: exactText(label) }) }).locator('button[role="combobox"], input[role="combobox"]'),
  ],
  /** By stored value or by text: they differ for some picklists (country "US" / "United States"). */
  option: (page, value) => [
    page.locator(`lightning-base-combobox-item[data-value="${value}"]`)
      .or(page.locator('lightning-base-combobox-item').filter({ hasText: exactText(value) })),
  ],
  tab: (page, name) => [page.locator(`a[data-label="${name}"]`)],
};

module.exports = { heal, findNow, fallbacksFor, exactText };
