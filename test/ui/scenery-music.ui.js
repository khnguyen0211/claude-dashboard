// Plan 15 rows 5-9 in a real browser with real sound (nobody hears it: headless): silent until asked, plays, follows the scenery, goes on
// from page to page, one tab at a time.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { USAGE, seedDay } from './support/seed.js';
import { choose, until } from './support/scenery-probe.js';
import { Sandbox } from '../support/sandbox.js';

process.env.FAKE_CLAUDE_USAGE = USAGE;
const { launchBrowser, openPage } = await import('./support/ui-browser.js');
const sandbox = new Sandbox().activate();
const { startTestServer, fakeSessionManager } = await import('../support/test-server.js');
let app;
let browser;
let base;

before(async () => {
  app = await startTestServer({ sessionManager: fakeSessionManager([]) });
  base = `http://localhost:${app.port}`;
  browser = await launchBrowser();
});
beforeEach(async () => {
  app.auth.authenticated = true;
  await seedDay(app, sandbox);
  await app.post('/api/settings', { scenery: 'winter' });
});
after(async () => {
  await browser?.close();
  await app.close();
  sandbox.dispose();
});

/** A piece is worked out before it is heard: a second on a quiet machine, several beside other work. */
const WORKED_OUT = 20;

/** Counts what the page does with sound, and listens at the exit. */
function listen() {
  window.heard = { contexts: [], begun: 0 };
  const Real = window.AudioContext;
  window.AudioContext = class extends Real {
    constructor(...args) {
      super(...args);
      window.heard.contexts.push(this);
      const exit = new AnalyserNode(this, { fftSize: 2048 });
      exit.connect(super.destination);
      window.heard.exit = exit;
    }
    get destination() {
      return window.heard.exit ?? super.destination;
    }
  };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    if (this.context instanceof Real && !this.loop) window.heard.begun++;
    return start.apply(this, args);
  };
}
const level = (page) =>
  page.evaluate(() => {
    if (!window.heard.exit) return 0;
    const wave = new Float32Array(2048);
    window.heard.exit.getFloatTimeDomainData(wave);
    return Math.max(...wave.map(Math.abs));
  });
const begun = (page) => page.evaluate(() => window.heard.begun);
const pressed = (page) => page.locator('#music-key').getAttribute('aria-pressed');
const go = async (page, url) => {
  await page.goto(`${base}${url}`);
  await page.locator('#music-key').waitFor();
};
async function on(scenario) {
  const ui = await openPage(browser, { motion: true });
  await ui.page.context().addInitScript(listen);
  try {
    await scenario(ui, ui.page);
  } finally {
    await ui.close();
  }
}

test('silent when opened, on every page: no sound is even prepared', () =>
  on(async (_ui, page) => {
    for (const url of ['/', '/manage/', '/manage/projects/']) {
      await go(page, url);
      await page.waitForTimeout(300);
      assert.equal(await pressed(page), 'false');
      assert.equal(await page.evaluate(() => window.heard.contexts.length), 0, url);
    }
  }));

test('a click plays, another scenery brings its own piece, a second click ends in silence', () =>
  on(async (_ui, page) => {
    await go(page, '/manage/');
    await page.locator('#music-key').click();
    assert.equal(await pressed(page), 'true');
    await until(() => level(page), (v) => v > 0.004, 'music is heard', WORKED_OUT);
    const before = await begun(page);
    await choose(page, 'tet');
    await page.keyboard.press('Escape');
    await until(() => begun(page), (n) => n > before, 'the piece of the new scenery began', WORKED_OUT);
    await page.locator('#music-key').click();
    assert.equal(await pressed(page), 'false');
    await page.waitForTimeout(4200);
    assert.equal(await page.evaluate(() => window.heard.contexts[0].state), 'suspended', 'nothing goes on in the background');
  }));

test('it goes on from page to page, in place and to the home page', () =>
  on(async (_ui, page) => {
    await go(page, '/manage/');
    await page.locator('#music-key').click();
    await until(() => begun(page), (n) => n > 0, 'began', WORKED_OUT);
    await page.locator('.ad-side [data-page="usage"]').click();
    await page.waitForURL('**/manage/usage/');
    assert.equal(await page.evaluate(() => window.heard.contexts.length), 1, 'the same music, not started again');
    await page.locator('.ad-brand').click();
    await page.waitForURL(`${base}/`);
    await page.locator('#music-key[aria-pressed="true"]').waitFor();
    await until(() => begun(page), (n) => n > 0, 'goes on at home', WORKED_OUT);
  }));

test('one tab at a time; a new tab is silent', () =>
  on(async (_ui, page) => {
    await go(page, '/manage/');
    await page.locator('#music-key').click();
    const other = await page.context().newPage();
    await go(other, '/manage/usage/');
    assert.equal(await pressed(other), 'false');
    await other.locator('#music-key').click();
    await page.locator('#music-key[aria-pressed="false"]').waitFor();
    assert.equal(await pressed(other), 'true');
    await other.close();
  }));
