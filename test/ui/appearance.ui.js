// Plan 08 rows 6-8, in a real browser on the real server: the owner's appearance. A colour mode applies at once and
// stays after F5; another UI reloads every page in it; the home page's "Giao diện" popup is locked until Windows Hello.
// Runs in both UIs (`npm run test:ui` and `npm run test:ui:console`): each scenario starts from the run's UI.
import { test, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Sandbox } from '../support/sandbox.js';
import { UI_THEME, WIDTHS, launchBrowser, openPage } from './support/ui-browser.js';

const sandbox = new Sandbox().activate();
const { startTestServer } = await import('../support/test-server.js');
let app;
let browser;
let base;

const OTHER_UI = UI_THEME === 'sky' ? 'console' : 'sky';
const ROOT = path.resolve(import.meta.dirname, '..', '..');

before(async () => {
  app = await startTestServer();
  base = `http://localhost:${app.port}`;
  browser = await launchBrowser();
  sandbox.seed([{ id: 'a', uuid: 'uuid-a', email: 'khnguyen.learning@gmail.com', active: true }]);
});
afterEach(async () => {
  app.auth.authenticated = true;
  await app.post('/api/settings', { ui: UI_THEME, mode: 'system' }); // the next scenario starts from the run's UI
});
after(async () => {
  await browser?.close();
  await app.close();
  sandbox.dispose();
});

const html = (ui, attr) => ui.page.evaluate((a) => document.documentElement.dataset[a], attr);

async function openSettings(ui, url) {
  await ui.page.goto(url);
  await ui.page.waitForLoadState('networkidle');
  await ui.page.locator('#settings').click();
  await ui.page.locator('#settings-dialog[open] .ap').waitFor();
}

test('Cài đặt: Tối recolours the page at once (no reload) and stays after F5', async () => {
  const ui = await openPage(browser, { colorScheme: 'light' });
  try {
    await openSettings(ui, `${base}/manage/projects/`);
    assert.deepEqual([await html(ui, 'mode'), await html(ui, 'theme')], ['system', 'light'], 'Windows is light');
    await ui.page.evaluate(() => (window.__samePage = true));
    await ui.page.locator('#settings-dialog .ap-mode[data-mode="dark"]').click();
    assert.equal(await html(ui, 'theme'), 'dark');
    assert.equal(await ui.page.evaluate(() => window.__samePage), true, 'no reload for a colour mode');
    await ui.page.locator('#settings-dialog .ap-mode[aria-checked="true"]', { hasText: 'Tối' }).waitFor();
    await ui.check('appearance-settings-dark');
    await assertSaved({ mode: 'dark' });
    await ui.page.reload();
    assert.deepEqual([await html(ui, 'mode'), await html(ui, 'theme')], ['dark', 'dark'], 'F5 keeps it');
  } finally {
    await ui.close();
  }
});

async function assertSaved(expected) {
  const saved = (await app.get('/api/settings')).body;
  for (const [k, v] of Object.entries(expected)) assert.equal(saved[k], v, `saved ${k}`);
}

test(`Cài đặt: the other UI (${OTHER_UI}) reloads the page in it, and every page follows`, async () => {
  const ui = await openPage(browser);
  try {
    await openSettings(ui, `${base}/manage/`);
    assert.equal(await html(ui, 'ui'), UI_THEME);
    await Promise.all([ui.page.waitForEvent('load'), ui.page.locator(`#settings-dialog .ap-ui[data-ui="${OTHER_UI}"]`).click()]);
    assert.equal(await html(ui, 'ui'), OTHER_UI);
    await assertSaved({ ui: OTHER_UI });
    const consoleFont = () => ui.page.evaluate(() => getComputedStyle(document.body).fontFamily.includes('Space Grotesk'));
    for (const url of [`${base}/manage/`, `${base}/manage/projects/`, `${base}/`]) {
      await ui.page.goto(url);
      await ui.page.waitForLoadState('networkidle');
      assert.equal(await html(ui, 'ui'), OTHER_UI, url);
      assert.equal(await consoleFont(), OTHER_UI === 'console', `${url}: only that UI's stylesheets`);
    }
    await ui.check(`appearance-home-in-${OTHER_UI}`);
  } finally {
    await ui.close();
  }
});

// Plan 08 §2.5: a page that did not go through the server's applyAppearance (a server started before plan 08, an HTML
// file opened directly) has no data-ui and still carries every UI's <link>. It must be "Bầu trời" only: once, the owner's
// stale server sent both UIs' stylesheets and the Accounts page was the two layered on each other (labels over the avatar).
test('a page the server did not mark is "Bầu trời" only, never two UIs layered', async () => {
  const ui = await openPage(browser);
  try {
    const raw = fs.readFileSync(path.join(ROOT, 'dashboard', 'index.html'), 'utf8');
    assert.match(raw, /data-ui="console"/, 'the file on disk links both UIs');
    await ui.page.route(`${base}/manage/`, (route) => route.fulfill({ contentType: 'text/html; charset=utf-8', body: raw }));
    await ui.page.goto(`${base}/manage/`);
    await ui.page.waitForLoadState('networkidle');
    assert.equal(await html(ui, 'ui'), 'sky', 'no data-ui: "Bầu trời"');
    const sheets = await ui.page.evaluate(() => [...document.styleSheets].map((s) => s.href ?? '').filter((h) => h.includes('/console/')));
    assert.deepEqual(sheets, [], 'no stylesheet of "Bàn điều khiển"');
    assert.equal(await ui.page.evaluate(() => getComputedStyle(document.body).fontFamily.includes('Space Grotesk')), false);
  } finally {
    await ui.close();
  }
});

test('home: "Giao diện" is locked until Windows Hello, then changes the page at once', async () => {
  app.auth.authenticated = false;
  const failures = [];
  for (const size of WIDTHS) {
    const ui = await openPage(browser, { ...size, colorScheme: 'light' });
    try {
      await ui.page.goto(`${base}/`);
      await ui.page.locator('#appearance-open').click();
      await ui.page.locator('#appearance-unlock').waitFor();
      assert.equal(await ui.page.locator('#appearance-pop .ap-ui:not([disabled])').count(), 0, 'locked: no choice can be made');
      await ui.check(`appearance-home-locked-${size.name}`);
    } catch (err) {
      failures.push(err.message);
    } finally {
      await ui.close();
    }
  }
  if (failures.length) throw new Error(failures.join('\n'));

  app.auth.authenticated = true;
  const ui = await openPage(browser, { colorScheme: 'light' });
  try {
    await ui.page.goto(`${base}/`);
    await ui.page.locator('#appearance-open').click();
    await ui.page.locator('#appearance-pop .ap-mode[data-mode="dark"]:not([disabled])').click();
    assert.equal(await html(ui, 'theme'), 'dark');
    await assertSaved({ mode: 'dark' });
    await ui.check('appearance-home-open-dark');
    await ui.page.keyboard.press('Escape');
    assert.equal(await ui.page.locator('#appearance-pop').isHidden(), true, 'Esc closes the popup');
  } finally {
    await ui.close();
  }
});
