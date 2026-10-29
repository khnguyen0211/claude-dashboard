// The top bar never moves when the owner changes page (design-guidelines §5, checklist §7 #10): at every width the
// three managed pages (Accounts, Projects, a project's page) have the very same top bar, item for item: home link, page
// switch, account chip, Ctrl K, "Cài đặt", lock (plan 08 Q5: the Accounts page lost its folder box and ↻). Run by
// `npm run test:ui:console` too, so it holds in both UIs.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Sandbox } from '../support/sandbox.js';
import { WIDTHS, launchBrowser, openPage } from './support/ui-browser.js';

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

test('the top bar sits at the same place on every managed page, at every width', async () => {
  sandbox.seed([{ id: 'a', uuid: 'uuid-a', email: 'khnguyen.learning@gmail.com', active: true }]);
  const dir = path.join(sandbox.home, 'work', 'topbar-project');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'README.md'), '# x\n');
  const id = (await app.post('/api/projects', { path: dir, name: 'topbar-project' })).body.id;

  const failures = [];
  for (const size of WIDTHS) {
    const ui = await openPage(browser, size);
    try {
      // Accounts first: it reads /usage, so every chip after it shows the same last figures
      const accounts = await topbar(ui, `${base}/manage/`, TOP_BAR);
      const list = await topbar(ui, `${base}/manage/projects/`, TOP_BAR);
      const page = await topbar(ui, `${base}/manage/projects/detail/?id=${id}`, TOP_BAR);
      assert.deepEqual(page, list, `${size.name}: a project's page vs Projects`);
      assert.deepEqual(accounts, list, `${size.name}: Accounts vs Projects`);
    } catch (err) {
      failures.push(err.message);
    } finally {
      await ui.close();
    }
  }
  if (failures.length) throw new Error(failures.join('\n'));
});
