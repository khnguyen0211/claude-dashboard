// Plan 17 rows 6-8: the landing page (landing/, web/landing/) as it is published, opened from its built folder in a real browser: layout at
// every width in both languages, light and dark, and what the reader can press. Screenshots: test-output/ui/landing-*.png.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildLanding } from '../../scripts/build/build-landing.mjs';
import { auditLayout } from './support/layout-audit.js';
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

// What is left of common screens under the tabs, the address and the bookmarks, at 100-150%; windows snapped to half; tablets and phones.
// The owner's own window on 26/12/2026: 1382 x 637.
const WINDOWS = [
  ...[[1280, 585], [1366, 625], [1382, 637], [1440, 760], [1512, 830], [1522, 698], [1536, 720], [1600, 760], [1680, 900], [1920, 940]],
  ...[[2560, 1290], [3440, 1290], [960, 940], [1024, 640], [1093, 520], [1280, 1290], [1180, 820], [1024, 1300]],
  ...[[820, 1180], [768, 1024], [683, 625], [430, 932], [390, 844], [360, 740], [844, 390]],
];
for (const language of ['en', 'vi'])
  test(`${language}: on every common screen each picture is whole in one window: the opening with both cards, a chapter with its screen, the seasons with their keys`, async () => {
    const found = [];
    await on(language, async (page, ui) => {
      for (const [width, height] of WINDOWS) {
        await ui.setWidth({ width, height });
        // A window as low as a phone on its side scrolls; from 560px on nothing is cut
        const cut = await page.evaluate(async () => {
          const narrow = matchMedia('(max-width: 900px)').matches;
          const low = innerHeight < 560;
          const box = (s) => document.querySelector(s).getBoundingClientRect();
          const frames = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
          const out = [];
          const inside = (what, r, top = 0) => {
            if (r.top < top - 1 || r.bottom > innerHeight - 8) out.push(`${what}: ${Math.round(r.top)}..${Math.round(r.bottom)} of ${innerHeight}`);
          };
          const bar = box('.bar').height;
          scrollTo({ top: 0, behavior: 'instant' });
          await frames();
          if (!low) inside('the words of the opening', narrow ? box('.keys') : box('.opening-text'), bar);
          if (!low && !narrow) inside('the cards', box('.dock'), box('.keys').bottom);
          const wide = Math.max(...[...document.querySelectorAll('.opening h1 .w, .opening-text p')].map((el) => el.getBoundingClientRect().right));
          // Balanced: as much air over the words as under them, and air between the heading, the sentence and the keys
          if (!low && !narrow) {
            const [h1, p, keys] = ['.opening h1', '.opening-text p', '.keys'].map(box);
            const [over, under] = [h1.top - bar, box('.dock').top - keys.bottom];
            if (Math.abs(over - under) > 12) out.push(`not in the middle: ${Math.round(over)} over the words, ${Math.round(under)} under them`);
            if (p.top - h1.bottom < 16 || keys.top - p.bottom < 22) out.push(`crowded: ${Math.round(p.top - h1.bottom)} and ${Math.round(keys.top - p.bottom)} between the words`);
            const lines = (el) => new Set([...el.querySelectorAll('.w')].map((w) => Math.round(w.getBoundingClientRect().top))).size;
            for (const part of document.querySelectorAll('.opening h1 > span')) if (lines(part) > 1) out.push(`"${part.textContent}" does not keep one line`);
            const line = parseFloat(getComputedStyle(document.querySelector('.opening-text p')).lineHeight);
            if (p.height > line * 1.5) out.push(`read at a glance: the sentence takes ${Math.round(p.height / line)} lines`);
          }
          if (!narrow && wide > innerWidth * 0.62) out.push(`the words reach the tower: ${Math.round(wide)} of ${innerWidth}`);
          if (!narrow && !low) for (const [i, chapter] of [...document.querySelectorAll('.chapter')].entries()) {
            chapter.scrollIntoView({ block: 'center', behavior: 'instant' });
            await frames();
            await new Promise((done) => setTimeout(done, 60));
            inside(`the screen of chapter ${i + 1}`, box('.screens .is-now > *'), box('.sky-clock').bottom);
          }
          document.querySelector('#seasons').scrollIntoView({ behavior: 'instant' });
          await frames();
          if (!low) inside('the words of the seasons', box('.seasons-text'), bar);
          if (!low) inside('the keys of the seasons', box('.season-bar'), box('.seasons-text').bottom);
          return out;
        });
        // Each chapter's screen by itself keeps the layout rules too (on a wide window: the others hide it only there)
        for (let i = 0; width > 900 && i < 5; i++) {
          await page.evaluate((n) => document.querySelectorAll('.chapter')[n].scrollIntoView({ block: 'center', behavior: 'instant' }), i);
          await page.locator(`.screens .screen:nth-child(${i + 1}).is-now`).waitFor();
          cut.push(...(await page.evaluate(auditLayout)).map((c) => `chapter ${i + 1}: ${c}`));
        }
        // From the top: further down the picture of the night stands still and the words pass under it on purpose
        await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
        cut.push(...(await page.evaluate(auditLayout)));
        found.push(...cut.map((c) => `${width}x${height} ${c}`));
      }
    });
    assert.deepEqual(found, []);
  });

test('"Use" hands the machine over: the other account is in the card, the one before is among the others', () =>
  on('en', async (page) => {
    assert.equal(await page.locator('#card-now h2').textContent(), 'Work');
    await page.getByRole('button', { name: 'Use Personal' }).click();
    assert.equal(await page.locator('#card-now h2').textContent(), 'Personal');
    assert.match(await page.locator('#card-now').innerText(), /personal\.demo@example\.com/);
    assert.deepEqual(await page.locator('#card-others .nm').allTextContents(), ['Work', 'Team', 'Side']);
    assert.ok(await page.locator('.opening.is-passing').count(), 'the light passes over the sentence');
    assert.equal(await page.locator('.opening.is-lit h1 .lit').textContent(), 'light', 'the word of the lamp is lit with it');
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
