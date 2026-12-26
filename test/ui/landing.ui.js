// Plan 17 rows 6-8: the landing page (landing/, web/landing/) as it is published, opened from its built folder in a real browser: layout at
// every width in both languages, light and dark, and what the reader can press. Screenshots: test-output/ui/landing-*.png.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildLanding } from '../../scripts/build-landing.mjs';
import { WIDTHS, launchBrowser, openPage } from './support/ui-browser.js';

let browser;
let site;
before(async () => {
  site = await buildLanding(fs.mkdtempSync(path.join(os.tmpdir(), 'cad-landing-ui-')));
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  fs.rmSync(site, { recursive: true, force: true });
});

const address = (language) => pathToFileURL(path.join(site, language === 'vi' ? 'vi/index.html' : 'index.html')).href;

async function on(language, scenario, { mode, ...options } = {}) {
  const ui = await openPage(browser, options);
  try {
    if (mode) await ui.page.addInitScript((m) => localStorage.getItem('landing.mode') ?? localStorage.setItem('landing.mode', m), mode);
    await ui.page.goto(address(language));
    await ui.page.locator('.scene.is-drawn').first().waitFor();
    await scenario(ui.page, ui);
    assert.deepEqual(ui.errors, []);
  } finally {
    await ui.close();
  }
}
const goTo = (page, id) => page.evaluate((to) => document.getElementById(to).scrollIntoView({ behavior: 'instant' }), id);

for (const [language, mode] of [
  ['en', 'dark'],
  ['vi', 'light'],
])
  test(`${language}, ${mode}: every part holds at every width`, async () => {
    const results = await Promise.allSettled(
      WIDTHS.map((size) =>
        on(
          language,
          async (page, ui) => {
            // Every picture is drawn before the whole page is photographed
            for (const id of ['night', 'seasons', 'install']) {
              await goTo(page, id);
              await page.waitForTimeout(250);
            }
            await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
            await page.locator('#close-scene.is-drawn').waitFor();
            await page.evaluate(() => scrollTo(0, 0));
            await ui.check(`landing-${language}-${mode}-${size.name}`);
          },
          { ...size, mode },
        ),
      ),
    );
    const failures = results.filter((r) => r.status === 'rejected').map((r) => r.reason.message);
    if (failures.length) throw new Error(failures.join('\n'));
  });

test('"Use" hands the machine over: the other account is in the card, the one before is among the others', () =>
  on('en', async (page) => {
    assert.equal(await page.locator('#card-now h2').textContent(), 'Work');
    await page.getByRole('button', { name: 'Use Personal' }).click();
    assert.equal(await page.locator('#card-now h2').textContent(), 'Personal');
    assert.match(await page.locator('#card-now').innerText(), /personal\.demo@example\.com/);
    assert.deepEqual(await page.locator('#card-others .nm').allTextContents(), ['Work', 'Team', 'Side']);
  }));

test('light / dark is remembered here; another language is its own page, at the same part', () =>
  on('en', async (page) => {
    const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
    assert.equal(await theme(), 'dark', 'the evening the page is drawn for');
    await page.locator('#theme-key').click();
    assert.equal(await theme(), 'light');
    await page.locator('nav a[href="#tokens"]').click();
    await page.locator('[data-lang-key="vi"]').click();
    await page.waitForURL(/vi\/index\.html#tokens$/);
    assert.equal(await page.evaluate(() => document.documentElement.lang), 'vi');
    assert.equal(await theme(), 'light', 'kept from the other page');
    await page.locator('[data-lang-key="en"]').click();
    await page.waitForURL((url) => !url.pathname.includes('/vi/'));
  }));

test('one night: the chapter being read shows its screen and its hour', () =>
  on('en', async (page) => {
    for (const [i, time] of ['19:30', '21:05', '21:06', '23:30', '06:20'].entries()) {
      await page.evaluate((n) => document.querySelectorAll('.chapter')[n].scrollIntoView({ block: 'center', behavior: 'instant' }), i);
      await page.locator(`.screens .screen:nth-child(${i + 1}).is-now`).waitFor();
      assert.equal(await page.locator('.sky-clock').textContent(), time);
      assert.equal(await page.locator('.screens .screen:visible').count(), 1);
    }
  }));

test('on a narrow window each screen stands under its own words', () =>
  on(
    'en',
    async (page) => {
      assert.equal(await page.locator('.chapter .screen').count(), 5);
      assert.equal(await page.locator('.screens .screen').count(), 0);
    },
    { width: 390, height: 844 },
  ));

test('the seasons: today’s first, another one dresses the island and is what the music follows', () =>
  on('en', async (page) => {
    await goTo(page, 'seasons');
    const keys = page.locator('#season-keys button');
    assert.equal(await page.locator('#season-keys [aria-pressed="true"]').count(), 1);
    const other = page.locator('#season-keys [aria-pressed="false"]').first();
    const id = await other.getAttribute('data-season');
    const picture = () => page.evaluate(() => document.querySelector('#season-scene canvas').toDataURL('image/jpeg', 0.3));
    const before = await picture();
    await other.click();
    assert.equal(await page.locator('#season-keys [aria-pressed="true"]').getAttribute('data-season'), id);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.scenery), id);
    await page.waitForTimeout(400);
    assert.notEqual(await picture(), before);
    assert.ok((await keys.count()) >= 9);
  }));

test('without a script every word is there', async () => {
  const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1366, height: 768 } });
  const page = await context.newPage();
  await page.goto(address('en'));
  for (const words of ['Only the account changes.', 'You change the watch', 'Moved, never copied', 'npm install'])
    assert.ok(await page.getByText(words).first().isVisible(), words);
  await context.close();
});
