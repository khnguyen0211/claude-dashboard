// Plan 14 in a real browser: the Projects page as a list or as cards, quiet projects folded or small, a project's head that stays in
// sight, and all of it remembered.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { S, USAGE, seedDay } from './support/seed.js';
import { writeTranscript } from './support/transcript-writer.js';
import { Sandbox } from '../support/sandbox.js';

process.env.FAKE_CLAUDE_USAGE = USAGE;
const { WIDTHS, launchBrowser, openPage } = await import('./support/ui-browser.js');
const sandbox = new Sandbox().activate();
const { startTestServer, fakeSessionManager } = await import('../support/test-server.js');
const opened = [];
let app;
let browser;
let base;
let quiet;

before(async () => {
  app = await startTestServer({ sessionManager: fakeSessionManager([]), opened });
  base = `http://localhost:${app.port}`;
  browser = await launchBrowser();
});
beforeEach(async () => {
  app.auth.authenticated = true;
  await seedDay(app, sandbox);
  const dir = path.join(sandbox.home, 'work', 'old-crm');
  fs.mkdirSync(dir, { recursive: true });
  for (let i = 0; i < 3; i++) writeTranscript(sandbox.live.dir, dir, S(40 + i), [{ at: new Date(Date.now() - (30 + i) * 86_400_000), prompt: 'x' }], { title: `CRM ${i}` });
  quiet = (await app.post('/api/projects', { path: dir, name: 'old-crm' })).body.id;
  for (let i = 0; i < 60; i++) {
    const list = (await app.get(`/api/projects/${quiet}/conversations`)).body;
    if (!list.indexing && list.items.length) break;
    await new Promise((r) => setTimeout(r, 50));
  }
});
after(async () => {
  await browser?.close();
  await app.close();
  sandbox.dispose();
});

const open = async (page) => {
  await page.goto(`${base}/manage/projects/`);
  await page.waitForLoadState('networkidle');
  await page.locator('[data-session]').first().waitFor();
};
async function on(scenario, options = {}) {
  const ui = await openPage(browser, options);
  try {
    await open(ui.page);
    await scenario(ui, ui.page);
  } finally {
    await ui.close();
  }
}
const pressed = (page, view) => page.locator(`[data-view="${view}"]`).getAttribute('aria-pressed');

for (const view of ['list', 'grid'])
  for (const colorScheme of ['light', 'dark'])
    test(`${view}, ${colorScheme}: holds at every width`, async () => {
      const results = await Promise.allSettled(
        WIDTHS.map((size) =>
          on(
            async (ui, page) => {
              if (view === 'grid') await page.locator('[data-view="grid"]').click();
              await page.locator(view === 'grid' ? '.prj.is-small' : 'tr.gr').first().waitFor();
              await ui.check(`projects-${view}-${colorScheme}-${size.name}`);
            },
            { ...size, colorScheme },
          ),
        ),
      );
      assert.deepEqual(results.filter((r) => r.status === 'rejected').map((r) => r.reason.message), []);
    });

test('a project not used for two weeks starts folded and says when it was used; opened, it stays open after a reload', () =>
  on(async (_ui, page) => {
    const group = page.locator(`tbody[data-project="${quiet}"]`);
    assert.equal(await group.locator('tr[data-session]').count(), 0);
    assert.match(await group.locator('.gr').textContent(), /3 conversation\s*·\s*dùng lần cuối \d\d\/\d\d/);
    await group.locator('.gr-fold').click();
    assert.equal(await group.locator('tr[data-session]').count(), 3);
    await page.reload();
    await group.locator('tr[data-session]').first().waitFor();
    // What is searched for is never hidden by the fold the page chose itself
    await group.locator('.gr-fold').click();
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.locator('[data-filter-input]').fill('CRM 1');
    await group.locator('tr[data-session]').first().waitFor();
  }));

test('cards: the choice is remembered, a quiet project is small, search and filters work on them, resume opens a terminal', () =>
  on(async (_ui, page) => {
    assert.equal(await pressed(page, 'list'), 'true');
    await page.locator('[data-view="grid"]').click();
    assert.equal(await page.locator('table').count(), 0);
    await page.reload();
    await page.locator('.prj').first().waitFor();
    assert.equal(await pressed(page, 'grid'), 'true');
    assert.equal(await page.locator(`.prj.is-small[data-project="${quiet}"] li`).count(), 0);
    const sample = page.locator('.prj', { hasText: 'sample-app' });
    await sample.locator('li[data-session]').first().waitFor();
    assert.equal(await sample.locator('li[data-session]').count(), 3);
    assert.match(await sample.locator('footer .lk').textContent(), /Thêm 9/);

    await page.locator('[data-filter="starred"]').click();
    assert.deepEqual(await page.locator('.prj li').evaluateAll((els) => els.map((e) => e.dataset.session)), [S(3)]);
    await page.locator('[data-filter="all"]').click();
    await page.locator('[data-filter-input]').fill('CRM 1');
    await page.waitForFunction(() => document.querySelectorAll('.prj').length === 1);
    assert.equal(await page.locator('.prj li').count(), 1, 'found in the quiet project, shown in full');
    await page.locator('[data-filter-input]').fill('');
    await sample.locator('li[data-session]').first().waitFor();

    const before = opened.length;
    await sample.locator('[data-cmd="resume"]').first().click();
    await page.locator('#launch-dialog[open] #la-open').click(); // several accounts: asked first (plans/16)
    await page.locator('#toast').filter({ hasText: 'sample-app' }).waitFor();
    assert.equal(opened.length, before + 1);
    await sample.locator('li a').first().click();
    await page.waitForURL('**/manage/projects/detail/**');
  }));

test("a project's head stays under the column heads while its rows scroll", () =>
  on(
    async (_ui, page) => {
      const tops = await page.evaluate(async () => {
        const box = document.querySelector('.ad-grow .pb');
        box.scrollTop = 130;
        await new Promise((r) => requestAnimationFrame(r));
        const head = document.querySelector('tr.gr td').getBoundingClientRect();
        const row = document.elementFromPoint(head.left + 200, head.top + 24);
        return { under: head.top - document.querySelector('.ses thead th').getBoundingClientRect().bottom, seen: Boolean(row.closest('tr.gr')) };
      });
      assert.ok(Math.abs(tops.under) <= 1, `under the heads: ${tops.under}`);
      assert.ok(tops.seen, 'nothing lies over it');
    },
    { width: 1366, height: 500 },
  ));
