// A project's page v4 (mockups/project-detail-v4.html), Conversations and Harness tabs, in a real browser on the
// real server and API (sandbox home, transcripts shaped like real Claude Code 2.1.304): every state at every width
// (screenshots test-output/ui/conv-*.png, harness-*.png), then real clicks (choose, ★, hide, "ẩn:", + Mới, tabs in
// the URL with Back / F5), and the [data-wide] layout rule proven red on a broken work area.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Sandbox } from '../support/sandbox.js';
import { WIDTHS, launchBrowser, openPage } from './support/ui-browser.js';
import { auditLayout } from './support/layout-audit.js';
import { sessionId, writeTranscript } from './support/transcript-writer.js';

const sandbox = new Sandbox().activate();
const { startTestServer, fakeSessionManager, claudeProcess, waitFor } = await import('../support/test-server.js');
const sessions = fakeSessionManager();
let app;
let browser;
let base;

before(async () => {
  app = await startTestServer({ sessionManager: sessions });
  base = `http://localhost:${app.port}`;
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  await app.close();
  sandbox.dispose();
});

const ACTIVE = { id: 'a', uuid: 'uuid-a', email: 'khnguyen.learning@gmail.com', active: true };
const ago = (hours) => new Date(Date.now() - hours * 3600_000);
const S = (n) => sessionId(n);

/** A project folder with Claude Code's setup, and its conversations: every kind of row the list can show. */
async function seed(name, { conversations = true } = {}) {
  sandbox.seed([ACTIVE]);
  const dir = path.join(sandbox.home, 'work', name);
  for (const rel of ['.claude/rules/frontend.md', '.claude/rules/tests.md', '.claude/skills/ui.md', 'apps/web/index.ts']) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), `# ${rel}\n`);
  }
  fs.writeFileSync(path.join(dir, 'CLAUDE.md'), '# CLAUDE.md\n\n@AGENTS.md\n');
  fs.writeFileSync(path.join(dir, 'AGENTS.md'), '# AGENTS.md\n');
  fs.writeFileSync(path.join(dir, '.claude', 'settings.json'), '{}\n');
  sessions.processes = [];
  sessions.agents = [];
  if (conversations) {
    const live = sandbox.live.dir;
    const t = (h, prompt) => ({ at: ago(h), prompt });
    writeTranscript(live, dir, S(1), [t(3, 'Làm trang project v4'), t(0.2, 'Thêm tab Harness')], { title: 'Project page v4: tabs Conversations / Source / Harness' });
    writeTranscript(live, dir, S(2), [t(1, 'x')], {
      title: 'Một tiêu đề rất dài để xem dòng có bị cắt gọn bằng dấu ba chấm hay không, kể cả trên điện thoại',
      branch: 'feature/a-very-long-branch-name-to-cut',
    });
    writeTranscript(live, dir, S(3), [t(26, 'Sửa lỗi đăng nhập trong VS Code')], { entrypoint: 'claude-vscode' });
    writeTranscript(live, path.join(dir, 'apps', 'web'), S(4), [t(27, 'Chạy test của web')], { title: 'Test của apps/web' });
    writeTranscript(live, dir, S(5), [t(75, '/usage')], { reply: false });
    writeTranscript(live, dir, S(6), [t(240, 'Plan 03: Projects + Conversations')], { title: 'Plan 03: Projects + Conversations' });
    writeTranscript(live, dir, S(7), [t(2, 'script run')], { entrypoint: 'sdk-cli' }); // hidden like /resume
    writeTranscript(live, dir, S(8), [t(30, 'x')], { unknown: true });
    sessions.processes = [claudeProcess(4200)];
    sessions.agents = [{ pid: 4200, cwd: dir, kind: 'interactive', sessionId: S(1) }];
  }
  const id = (await app.post('/api/projects', { path: dir, name: 'Claude dashboard', pinned: true })).body.id;
  if (conversations) {
    await waitFor(async () => (await app.get(`/api/projects/${id}/conversations`)).body.items?.length === 7, 'conversations indexed');
    await app.post(`/api/projects/${id}/conversations/${S(1)}/mark`, { starred: true });
  }
  return id;
}

async function visit(ui, id, tab = '') {
  await ui.page.goto(`${base}/manage/projects/detail/?id=${id}${tab ? `&tab=${tab}` : ''}`);
  await ui.page.locator('.pd-name[data-project], .pd-name[role="alert"]').waitFor();
}

/** `settle: false` for a scenario that keeps a request open on purpose (the page never goes network-idle). */
async function atEveryWidth(label, scenario, { settle = true, colorScheme = 'dark' } = {}) {
  const failures = [];
  for (const size of WIDTHS) {
    const ui = await openPage(browser, { ...size, colorScheme });
    try {
      await scenario(ui);
      if (settle) await ui.page.waitForLoadState('networkidle');
      await ui.check(`${label}-${size.name}`);
    } catch (err) {
      failures.push(err.message);
    } finally {
      await ui.close();
    }
  }
  if (failures.length) throw new Error(failures.join('\n'));
}

test('the list: days, a running ★ one, long title / branch, VS Code, a sub-folder, no reply, an unknown format; -p hidden', async () => {
  const id = await seed('claude-account-dashboard');
  await atEveryWidth('conv', async (ui) => {
    await visit(ui, id);
    await ui.page.locator('.conv').nth(6).waitFor();
    assert.equal(await ui.page.locator('.conv').count(), 7);
    assert.deepEqual(await ui.page.locator('.day').allTextContents(), ['Hôm nay', 'Hôm qua', 'Tuần này', 'Cũ hơn']);
    assert.equal(await ui.page.locator(`.conv[data-session="${S(1)}"] .p-run`).count(), 1);
    assert.equal(await ui.page.locator(`.conv[data-session="${S(7)}"]`).count(), 0);
    assert.equal(await ui.page.locator('.pd-tabs .count').innerText(), '7');
    await ui.page.locator('#conversation-pane .vhead .t', { hasText: 'Project page v4' }).waitFor();
  });
  await atEveryWidth(
    'conv-light',
    async (ui) => {
      await visit(ui, id);
      await ui.page.locator('.conv').nth(6).waitFor();
    },
    { colorScheme: 'light' },
  );
});

test('search with no match; the first load (faded rows, never fake titles); still reading; a project with none', async () => {
  const id = await seed('claude-account-dashboard');
  await atEveryWidth('conv-search-none', async (ui) => {
    await visit(ui, id);
    await ui.page.locator('.conv').first().waitFor();
    await ui.page.locator('.search input').fill('không có gì khớp');
    await ui.page.locator('.conv-note', { hasText: 'Không có conversation nào khớp' }).waitFor();
  });
  await atEveryWidth('conv-loading', async (ui) => {
    await ui.page.route('**/conversations?*', () => {}); // never answered: faded rows stay
    await visit(ui, id);
    await ui.page.locator('.conv-ghost').first().waitFor();
  }, { settle: false });
  await atEveryWidth('conv-indexing', async (ui) => {
    await ui.page.route('**/conversations?*', async (route) => {
      const real = await (await route.fetch()).json();
      await route.fulfill({ json: { items: real.items.slice(0, 2), indexing: { done: 12, total: 63 } } });
    });
    await visit(ui, id);
    await ui.page.locator('.conv-note', { hasText: 'Đang đọc conversation (12/63)' }).waitFor();
    assert.equal(await ui.page.locator('.pd-tabs .count').count(), 0, 'no partial count on the tab');
  });
  const none = await seed('brand-new-project', { conversations: false });
  await atEveryWidth('conv-empty', async (ui) => {
    await visit(ui, none);
    await ui.page.locator('#conversation-pane [data-cmd="first"]', { hasText: 'Mở Claude' }).waitFor();
  });
});

test('Harness: guides, .claude parts with counts (empty ones faded), settings; a folder opens in place', async () => {
  const id = await seed('claude-account-dashboard', { conversations: false });
  await atEveryWidth('harness', async (ui) => {
    await visit(ui, id, 'harness');
    await ui.page.locator('.hitem[data-path=".claude/settings.json"]').waitFor();
    await ui.page.locator('.hitem[data-path=".claude/rules"]').click();
    await ui.page.locator('.hitem[data-path=".claude/rules/tests.md"]').click();
    await ui.page.locator('.crumbs b', { hasText: 'tests.md' }).waitFor();
    assert.equal(await ui.page.locator('.hitem.is-off').count(), 2, 'agents and commands: none yet');
  });
});

test('clicks: choose, ★, hide and "ẩn:", + Mới; tabs live in the URL (Back, F5)', async () => {
  const id = await seed('claude-account-dashboard');
  const ui = await openPage(browser, { width: 1366, height: 900 });
  try {
    await visit(ui, id);
    await ui.page.locator(`.conv[data-session="${S(6)}"]`).click();
    await ui.page.locator('#conversation-pane .vhead .t', { hasText: 'Plan 03' }).waitFor();
    await ui.page.locator('#conversation-pane [data-cmd="star"]').click();
    await ui.page.locator(`.conv[data-session="${S(6)}"] .p-pin`).waitFor();
    await ui.page.locator('.tog[data-filter="starred"]').click();
    await waitFor(async () => (await ui.page.locator('.conv').count()) === 2, 'only the starred ones');
    await ui.page.locator('.tog[data-filter="starred"]').click();
    // The whole list comes back and re-renders: choose a row once it is there (a click during the re-render lands on
    // whichever row moved under the pointer, as it would for a person)
    await waitFor(async () => (await ui.page.locator('.conv').count()) === 7, 'every conversation again');
    await ui.page.locator(`.conv[data-session="${S(6)}"]`).click();
    await ui.page.locator('#conversation-pane .vhead .t', { hasText: 'Plan 03' }).waitFor();
    await ui.page.locator('#conversation-pane [data-cmd="hide"]').click();
    await waitFor(async () => (await ui.page.locator(`.conv[data-session="${S(6)}"]`).count()) === 0, 'hidden from the list');
    await ui.page.locator('.search input').fill('ẩn:');
    await ui.page.locator(`.conv[data-session="${S(6)}"]`).waitFor();

    const launched = app.opened.length;
    await ui.page.locator('.pd-new').click();
    await waitFor(() => app.opened.length === launched + 1, 'a terminal opened');
    assert.equal(app.opened.at(-1).session.kind, 'new');

    await ui.page.locator('[data-tab-link="source"]').click();
    await ui.page.locator('.pd-tree .node').first().waitFor();
    assert.match(ui.page.url(), /[?&]tab=source/);
    await ui.page.locator('[data-tab-link="harness"]').click();
    await ui.page.goBack();
    await ui.page.locator('.pd-tree .node').first().waitFor();
    assert.equal(await ui.page.locator('[data-tab-link="source"][aria-current="page"]').count(), 1);
    await ui.page.reload();
    await ui.page.locator('.pd-tree .node').first().waitFor();
    assert.equal(await ui.page.locator('.pd-pane[data-tab="conversations"]').isHidden(), true);
    assert.deepEqual(ui.errors, []);
  } finally {
    await ui.close();
  }
});

test('the [data-wide] rule is red on a broken work area (too wide, off centre) and green on the real one', async () => {
  const id = await seed('claude-account-dashboard', { conversations: false });
  const ui = await openPage(browser, { width: 1920, height: 1080 });
  try {
    await visit(ui, id);
    const wide = /wide block breaks its limits/;
    assert.equal((await ui.page.evaluate(auditLayout)).some((p) => wide.test(p)), false);
    await ui.page.locator('.pd-work').evaluate((el) => (el.style.width = '1400px'));
    assert.ok((await ui.page.evaluate(auditLayout)).some((p) => wide.test(p)), 'red when wider than 1200px');
    await ui.page.locator('.pd-work').evaluate((el) => ((el.style.width = ''), (el.style.marginLeft = '60px')));
    assert.ok((await ui.page.evaluate(auditLayout)).some((p) => wide.test(p)), 'red when off centre');
    await ui.page.locator('.pd-work').evaluate((el) => ((el.style.marginLeft = ''), (el.style.width = '')));
    await ui.page.locator('.topbar').evaluate((el) => (el.style.width = '1150px')); // the wide block's exception covers only itself
    const others = await ui.page.evaluate(auditLayout);
    assert.ok(others.some((p) => /wider than the page column: header/.test(p)) && others.some((p) => /content wider than its box/.test(p)), others.join('\n'));
    await ui.page.locator('.topbar').evaluate((el) => (el.style.width = ''));
    await ui.page.locator('.pd-work').evaluate((el) => (el.removeAttribute('data-wide'), (el.style.width = '1150px')));
    assert.ok((await ui.page.evaluate(auditLayout)).some((p) => /wider than the page column/.test(p)), 'red without data-wide');
  } finally {
    await ui.close();
  }
});
