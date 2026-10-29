// Plan 08 rows 6-8, 15, 17-19, in a real browser on the real server: the owner's appearance, chosen with the "Giao diện"
// key of every page (decision 63). A colour mode applies at once and stays after F5; another UI reloads every page in it;
// the other open tabs follow at once; the home page's "Giao diện" popup is locked until Windows Hello.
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

/** The "Giao diện" key in the screen's corner (decision 63) opened on a managed page, its choices enabled (the page has a session). */
async function openMenu(ui, url) {
  await ui.page.goto(url);
  await ui.page.waitForLoadState('networkidle');
  await ui.page.locator('#appearance-open').click();
  await ui.page.locator('#appearance-pop .ap-ui:not([disabled])').first().waitFor();
}

test('corner "Giao diện" key: Tối recolours the page at once (no reload) and stays after F5', async () => {
  const ui = await openPage(browser, { colorScheme: 'light' });
  try {
    await openMenu(ui, `${base}/manage/projects/`);
    assert.deepEqual([await html(ui, 'mode'), await html(ui, 'theme')], ['system', 'light'], 'Windows is light');
    await ui.page.evaluate(() => (window.__samePage = true));
    await ui.page.locator('#appearance-pop .ap-mode[data-mode="dark"]').click();
    assert.equal(await html(ui, 'theme'), 'dark');
    assert.equal(await ui.page.evaluate(() => window.__samePage), true, 'no reload for a colour mode');
    await ui.page.locator('#appearance-pop .ap-mode[aria-checked="true"]', { hasText: 'Tối' }).waitFor();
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

// Decision 63: the key is in the screen's corner on every managed page too, the popup lies on top of the page and inside the screen at
// every width (phones too: changing the look is not a computer-only action), and "Cài đặt" no longer holds the appearance
test('corner "Giao diện" key on every managed page, at every width: the popup on top of the page, inside the screen', async () => {
  const failures = [];
  for (const size of WIDTHS) {
    const ui = await openPage(browser, size);
    try {
      for (const [name, url] of [['accounts', '/manage/'], ['projects', '/manage/projects/']]) {
        await openMenu(ui, `${base}${url}`);
        const pop = await ui.page.locator('#appearance-pop').evaluate((el) => {
          const r = el.getBoundingClientRect();
          // a point inside the popup and inside the viewport (a tall popup on a phone goes below the fold)
          const top = document.elementFromPoint(r.left + r.width / 2, Math.min(r.top + r.height / 2, (r.top + innerHeight) / 2));
          return { left: r.left, right: r.right, onTop: el.contains(top), width: innerWidth };
        });
        assert.ok(pop.left >= 0 && pop.right <= pop.width, `${name}: inside the screen (${pop.left}..${pop.right} of ${pop.width})`);
        assert.ok(pop.onTop, `${name}: nothing of the page covers the popup`);
        await ui.check(`appearance-corner-${name}-${size.name}`);
      }
      await ui.page.keyboard.press('Escape');
      if (size.width > 760) {
        await ui.page.locator('#settings').click();
        await ui.page.locator('#settings-dialog[open] .ts-choice').first().waitFor();
        assert.equal(await ui.page.locator('#settings-dialog .ap').count(), 0, '"Cài đặt" holds the terminal only');
      }
    } catch (err) {
      failures.push(`${size.name}: ${err.message}`);
    } finally {
      await ui.close();
    }
  }
  if (failures.length) throw new Error(failures.join('\n'));
});

// The owner's browser runs the entrance animations, the other scenarios do not (reduced motion): once, the popup of a key put in the top bar
// was cut off by the top bar there (overflow-x: clip + its "rise" animation) and could be used once, never to switch back
test('with real motion, the corner key switches the UI there and back, again and again, and every colour mode', async () => {
  for (const url of ['/manage/projects/', '/manage/']) {
    const ui = await openPage(browser, { colorScheme: 'light', motion: true });
    try {
      await ui.page.goto(`${base}${url}`);
      await ui.page.waitForLoadState('networkidle');
      for (let i = 0; i < 3; i++) {
        const target = (await html(ui, 'ui')) === 'sky' ? 'console' : 'sky'; // always the other one: there and back
        await ui.page.locator('#appearance-open').click();
        const choice = ui.page.locator(`#appearance-pop .ap-ui[data-ui="${target}"]:not([disabled])`);
        await choice.waitFor();
        await ui.page.waitForTimeout(400); // the popup's own entrance is over
        const hit = await choice.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
          return el.contains(top) ? 'ok' : `${top?.tagName}.${top?.className}`;
        });
        assert.equal(hit, 'ok', `${url} → ${target}: the choice is on top, clickable`);
        await Promise.all([ui.page.waitForEvent('load'), choice.click()]);
        await ui.page.waitForLoadState('networkidle');
        assert.equal(await html(ui, 'ui'), target, `${url}: now ${target}`);
      }
      for (const mode of ['dark', 'light', 'system']) {
        await ui.page.locator('#appearance-open').click();
        await ui.page.locator(`#appearance-pop .ap-mode[data-mode="${mode}"]`).click();
        await ui.page.waitForFunction((m) => document.documentElement.dataset['mode'] === m, mode);
        await ui.page.keyboard.press('Escape');
        await ui.page.locator('#appearance-pop').waitFor({ state: 'hidden' });
      }
    } finally {
      await ui.close();
    }
  }
});

// Decision 63: a choice made in one tab shows in the other open tabs at once (BroadcastChannel): a colour mode without
// reloading them, another UI by reloading them in it
test('another open tab follows at once: the colour mode without reloading, the UI by reloading in it', async () => {
  const ui = await openPage(browser, { colorScheme: 'light' });
  try {
    const other = await ui.page.context().newPage();
    await other.goto(`${base}/manage/projects/`);
    await other.waitForLoadState('networkidle');
    await other.evaluate(() => (window.__samePage = true));
    await openMenu(ui, `${base}/manage/`);
    await ui.page.locator('#appearance-pop .ap-mode[data-mode="dark"]').click();
    await other.waitForFunction(() => document.documentElement.dataset['theme'] === 'dark', null, { timeout: 5000 });
    assert.equal(await other.evaluate(() => window.__samePage), true, 'the other tab was not reloaded for a colour mode');
    assert.equal(await other.evaluate(() => document.documentElement.dataset['mode']), 'dark');

    await Promise.all([
      other.waitForEvent('load'),
      ui.page.waitForEvent('load'),
      ui.page.locator(`#appearance-pop .ap-ui[data-ui="${OTHER_UI}"]`).click(),
    ]);
    assert.equal(await other.evaluate(() => document.documentElement.dataset['ui']), OTHER_UI, 'the other tab reloaded in it');
    assert.equal(await html(ui, 'ui'), OTHER_UI);
  } finally {
    await ui.close();
  }
});

test(`corner "Giao diện" key: the other UI (${OTHER_UI}) reloads the page in it, and every page follows`, async () => {
  const ui = await openPage(browser);
  try {
    await openMenu(ui, `${base}/manage/`);
    assert.equal(await html(ui, 'ui'), UI_THEME);
    await Promise.all([ui.page.waitForEvent('load'), ui.page.locator(`#appearance-pop .ap-ui[data-ui="${OTHER_UI}"]`).click()]);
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
