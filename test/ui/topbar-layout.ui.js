// The top bar never moves when the owner changes page (design-guidelines §5, checklist §7 #10): at every width the
// three managed pages (Accounts, Projects, a project's page) have the very same top bar, item for item: home link, page
// switch, account chip, Ctrl K, "Cài đặt", lock (plan 08 Q5: the Accounts page lost its folder box and ↻); the "Giao diện" key
// is fixed in the screen's top right corner, at the same place on these pages and the home page (decision 63). Run by
// `npm run test:ui:console` too, so it holds in both UIs.
// Worst case on purpose: the widest figures the chip can show (100% · 100%) and, besides the 4 usual widths, the two in
// between where the page column starts to reach the corner key (1280, 1024): the bar must stay ONE row everywhere.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Sandbox } from '../support/sandbox.js';
import { WIDTHS, launchBrowser, openPage } from './support/ui-browser.js';

process.env.FAKE_CLAUDE_USAGE = [
  'Current session: 100% used · resets 1:50pm (Asia/Ho_Chi_Minh)',
  'Current week (all models): 100% used · resets Oct 14, 9am (Asia/Ho_Chi_Minh)',
].join('\n');
const SIZES = [
  ...WIDTHS,
  { name: 'laptop-1280', width: 1280, height: 800 },
  { name: 'tablet-1024', width: 1024, height: 768 },
];

const sandbox = new Sandbox().activate();
const { startTestServer } = await import('../support/test-server.js');
let app;
let browser;
let base;

before(async () => {
  app = await startTestServer();
  base = `http://localhost:${app.port}`;
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  await app.close();
  sandbox.dispose();
});

const TOP_BAR = ['.topbar .home-link', '.topbar .nav', '.topbar .chip', '#quick-open', '#settings', '#lock'];

/** Box of each selector in the top bar ('hidden' when not shown at this width). */
async function topbar(ui, url, selectors) {
  await ui.page.goto(url);
  await ui.page.waitForLoadState('networkidle');
  await ui.page.evaluate(() => document.fonts.ready);
  const boxes = {};
  for (const s of selectors) {
    const el = ui.page.locator(s).first();
    const box = (await el.count()) ? await el.boundingBox() : null;
    boxes[s] = box ? [box.x, box.y, box.width, box.height].map(Math.round).join(',') : 'missing or hidden';
  }
  return boxes;
}

/** Every shown item on one row: their vertical centres within 4px of each other. */
function assertOneRow(boxes, label) {
  const centres = Object.entries(boxes)
    .filter(([, b]) => b !== 'missing or hidden')
    .map(([s, b]) => {
      const [, y, , h] = b.split(',').map(Number);
      return [s, y + h / 2];
    });
  const ys = centres.map(([, c]) => c);
  assert.ok(Math.max(...ys) - Math.min(...ys) <= 4, `${label}: one row (${centres.map(([s, c]) => `${s} @${c}`).join(', ')})`);
}

test('the top bar sits at the same place on every managed page, at every width', async () => {
  sandbox.seed([{ id: 'a', uuid: 'uuid-a', email: 'khnguyen.learning@gmail.com', active: true }]);
  const dir = path.join(sandbox.home, 'work', 'topbar-project');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'README.md'), '# x\n');
  const id = (await app.post('/api/projects', { path: dir, name: 'topbar-project' })).body.id;

  const failures = [];
  for (const size of SIZES) {
    const ui = await openPage(browser, size);
    try {
      // Accounts first: it reads /usage, so every chip after it shows the same last figures
      const accounts = await topbar(ui, `${base}/manage/`, TOP_BAR);
      const list = await topbar(ui, `${base}/manage/projects/`, TOP_BAR);
      const page = await topbar(ui, `${base}/manage/projects/detail/?id=${id}`, TOP_BAR);
      assert.deepEqual(page, list, `${size.name}: a project's page vs Projects`);
      assert.deepEqual(accounts, list, `${size.name}: Accounts vs Projects`);
      assertOneRow(list, size.name); // the same boxes on the three pages: checking one checks them all
    } catch (err) {
      failures.push(err.message);
    } finally {
      await ui.close();
    }
  }
  if (failures.length) throw new Error(failures.join('\n'));
});

/** Box of the "Giao diện" key and of every top bar item it must never cover. */
async function cornerKey(ui, url) {
  await ui.page.goto(url);
  await ui.page.waitForLoadState('networkidle');
  await ui.page.evaluate(() => document.fonts.ready);
  return ui.page.evaluate((items) => {
    const box = (el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    };
    const key = box(document.querySelector('#appearance-open'));
    const shown = items.flatMap((s) => [...document.querySelectorAll(s)]).filter((el) => el.getClientRects().length);
    const covered = shown.filter((el) => {
      const b = box(el);
      return b.left < key.right && b.right > key.left && b.top < key.bottom && b.bottom > key.top;
    });
    return { key, fromRight: document.documentElement.clientWidth - key.right, covered: covered.map((el) => el.id || el.className) };
  }, TOP_BAR);
}

// Decision 63: the owner wants the home page's "Giao diện" key on every page at the very same place, the screen's top
// right corner; the managed pages' top bar leaves it room instead of the key moving into it
test('the "Giao diện" key sits in the top right corner at the same place on every page, never over the top bar', async () => {
  const id = (await app.get('/api/projects')).body[0]?.id;
  const failures = [];
  for (const size of SIZES) {
    const ui = await openPage(browser, size);
    try {
      const home = await cornerKey(ui, `${base}/`);
      for (const url of ['/manage/', '/manage/projects/', `/manage/projects/detail/?id=${id}`]) {
        const k = await cornerKey(ui, `${base}${url}`);
        assert.deepEqual(k.key, home.key, `${size.name} ${url}: the same place as on the home page`);
        assert.ok(k.fromRight <= 16, `${size.name} ${url}: at the right edge of the screen (${k.fromRight}px)`);
        assert.deepEqual(k.covered, [], `${size.name} ${url}: covers nothing of the top bar`);
      }
    } catch (err) {
      failures.push(err.message);
    } finally {
      await ui.close();
    }
  }
  if (failures.length) throw new Error(failures.join('\n'));
});
