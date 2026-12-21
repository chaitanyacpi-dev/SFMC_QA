// Tests of utils/healing.js itself, on a static page: no Salesforce.
const { test, expect } = require('@playwright/test');
const { heal, findNow, fallbacksFor } = require('../../utils/healing');

test.use({ storageState: { cookies: [], origins: [] } });

const PAGE = `
  <button name="SaveEdit" onclick="log.push('save')">Save</button>
  <button name="SaveAndNew" onclick="log.push('save and new')">Save &amp; New</button>
  <button class="twin" onclick="log.push('twin')">A</button>
  <button class="twin" onclick="log.push('twin')">B</button>
  <button id="off" disabled>Off</button>
  <script>window.log = [];</script>`;

const log = (page) => page.evaluate(() => /** @type {any} */ (window).log);
const heals = () => test.info().annotations.filter((a) => a.type === 'healed').map((a) => a.description);

test.beforeEach(async ({ page }) => {
  delete process.env.HEAL;
  await page.setContent(PAGE);
});
test.afterEach(() => {
  delete process.env.HEAL;
});

test('a working primary is used and nothing is reported', async ({ page }) => {
  await heal('ok', page.locator('[name="SaveEdit"]'), page.locator('[name="SaveAndNew"]')).click();
  expect(await log(page)).toEqual(['save']);
  expect(heals()).toEqual([]);
});

test('a broken primary heals, acts once and is reported', async ({ page }) => {
  const save = heal('broken', page.locator('#gone'), ...fallbacksFor.button(page, 'Save', 'SaveEdit'));
  await save.click({ timeout: 2_000 });
  expect(await log(page)).toEqual(['save']);
  expect(heals()).toHaveLength(1);
  expect(heals()[0]).toContain("broken: primary locator('#gone') not found, used locator('button[name=\"SaveEdit\"]");
});

test('the text fallback for Save does not take "Save & New"', async ({ page }) => {
  await heal('text', page.locator('#gone'), fallbacksFor.button(page, 'Save', 'other')[1]).click({ timeout: 2_000 });
  expect(await log(page)).toEqual(['save']);
});

test('an ambiguous fallback is refused and the next one is used', async ({ page }) => {
  await heal('twins', page.locator('#gone'), page.locator('.twin'), page.locator('[name="SaveEdit"]')).click({ timeout: 2_000 });
  expect(await log(page)).toEqual(['save']);
});

test('when nothing matches, the action fails and says so', async ({ page }) => {
  const error = await heal('none', page.locator('#gone'), page.locator('.twin')).click({ timeout: 2_000 }).catch((e) => e);
  expect(error.message).toContain('Timeout 2000ms exceeded');
  expect(error.message).toContain('none of the 1 fallback locator(s) of none matched exactly one visible element');
  expect(error.stack).not.toContain('utils\\healing.js');
  expect(await log(page)).toEqual([]);
});

test('a disabled primary is not healed', async ({ page }) => {
  const error = await heal('disabled', page.locator('#off'), page.locator('[name="SaveEdit"]')).click({ timeout: 2_000 }).catch((e) => e);
  expect(error.message).toContain('element is not enabled');
  expect(await log(page)).toEqual([]);
  expect(heals()).toEqual([]);
});

test('assertions, isVisible and count never heal', async ({ page }) => {
  const save = heal('assert', page.locator('#gone'), page.locator('[name="SaveEdit"]'));
  await save.click({ timeout: 2_000 });
  expect(await save.isVisible()).toBe(false);
  expect(await save.count()).toBe(0);
  await expect(expect(save).toBeVisible({ timeout: 300 })).rejects.toThrow(/element\(s\) not found/);
});

test('waiting for "hidden" follows the healed element', async ({ page }) => {
  const save = heal('hidden', page.locator('#gone'), page.locator('[name="SaveEdit"]'));
  await save.click({ timeout: 2_000 });
  const error = await save.waitFor({ state: 'hidden', timeout: 500 }).catch((e) => e);
  expect(error?.message).toContain('Timeout');
  await page.locator('[name="SaveEdit"]').evaluate((el) => el.remove());
  await save.waitFor({ state: 'hidden', timeout: 500 });
});

test('a primary that appears late is still preferred', async ({ page }) => {
  await page.evaluate(() => setTimeout(() => {
    document.body.insertAdjacentHTML('beforeend', '<button id="late" onclick="log.push(\'late\')">Late</button>');
  }, 700));
  await heal('late', page.locator('#late'), page.locator('[name="SaveEdit"]')).click({ timeout: 4_000 });
  expect(await log(page)).toEqual(['late']);
  expect(heals()).toEqual([]);
});

test('findNow returns the healed element, or null when there is none', async ({ page }) => {
  const found = await findNow(heal('now', page.locator('#gone'), page.locator('[name="SaveEdit"]')));
  await found.click();
  expect(await log(page)).toEqual(['save']);
  expect(await findNow(heal('never', page.locator('#gone'), page.locator('#gone-too')))).toBeNull();
});

test('HEAL=off switches healing off', async ({ page }) => {
  process.env.HEAL = 'off';
  const error = await heal('off', page.locator('#gone'), page.locator('[name="SaveEdit"]')).click({ timeout: 500 }).catch((e) => e);
  expect(error.message).toContain('Timeout 500ms exceeded');
  expect(await log(page)).toEqual([]);
});

test('HEAL=drill uses the fallback even when the primary works', async ({ page }) => {
  process.env.HEAL = 'drill';
  await heal('drill', page.locator('[name="SaveAndNew"]'), page.locator('[name="SaveEdit"]')).click();
  expect(await log(page)).toEqual(['save']);
});

test('HEAL=audit reports a fallback that finds another element', async ({ page }) => {
  process.env.HEAL = 'audit';
  await heal('audit', page.locator('[name="SaveEdit"]'), page.locator('[name="SaveAndNew"]'), page.getByText('Save', { exact: true })).click();
  expect(await log(page)).toEqual(['save']);
  const found = test.info().annotations.filter((a) => a.type === 'heal-audit').map((a) => a.description);
  expect(found[0]).toMatch(/^BAD audit: .*finds another element/);
  expect(found[1]).toMatch(/^ok audit/);
});
