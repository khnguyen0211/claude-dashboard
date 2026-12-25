// A project's page v4 (removed mockup project-detail-v4), Conversations and Harness tabs, in a real browser on the
// real server and API (sandbox home, transcripts shaped like real Claude Code 2.1.304): every state at every width
// (screenshots test-output/ui/conv-*.png, harness-*.png) — the list, the chosen one's turns, older pages, the "running
// elsewhere" popup — then real clicks (choose, ★, hide, "ẩn:", + Mới, ▶ Tiếp tục / ⑂ Bản sao and the popup's answers,
// tabs in the URL with Back / F5), and the [data-wide] layout rule proven red on a broken work area.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Sandbox } from '../support/sandbox.js';
import { WIDTHS, launchBrowser, openPage } from './support/ui-browser.js';
import { auditLayout } from './support/layout-audit.js';
import { lineId, sessionId, writeTranscript } from './support/transcript-writer.js';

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

const ACTIVE = { id: 'a', uuid: 'uuid-a', email: 'an.nguyen.demo@example.com', active: true };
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
    const t = (h, prompt, more = {}) => ({ at: ago(h), prompt, ...more });
    // Claude's Markdown as it writes it (decision 55): heading, table, list with bold + code, fenced code, raw HTML as text
    const answer = [
      'Xong: thêm tab `Harness` vào trang project.',
      '',
      '## Cấu trúc',
      '| Tab | Nội dung |',
      '|---|---|',
      '| **Conversations** | Danh sách + các lượt, một dòng rất dài để xem bảng cuộn trong khung của nó mà trang không cuộn ngang |',
      '| **Harness** | CLAUDE.md, `.claude/` |',
      '',
      '## Lưu ý',
      '- **Q-01:** topbar giữ nguyên ở 4 khổ',
      '  - kể cả điện thoại',
      '- Thẻ `<div>` trong chữ vẫn là chữ',
      '',
      '```bash',
      'npm run check',
      "EXEC REPORTING_DB.dbo.P_JOB_DATA_LOG @REPORT_TABLE = 'TBL_STORE_MATERIAL_LOSS', @REPORT_DATE = '20261001', @MODE = 'FULL';",
      '```',
    ].join('\n');
    writeTranscript(
      live,
      dir,
      S(1),
      [
        t(3, 'Làm trang project v4', { tools: ['Read', 'Read', 'Grep'] }),
        t(0.2, 'Thêm tab Harness', { answer, tools: ['Edit', 'Bash', 'Edit'] }),
      ],
      { title: 'Project page v4: tabs Conversations / Source / Harness' },
    );
    writeTranscript(live, dir, S(2), [t(1, 'x')], {
      title: 'Một tiêu đề rất dài để xem dòng có bị cắt gọn bằng dấu ba chấm hay không, kể cả trên điện thoại',
      branch: 'feature/a-very-long-branch-name-to-cut',
    });
    writeTranscript(live, dir, S(3), [t(26, 'Sửa lỗi đăng nhập trong VS Code')], { entrypoint: 'claude-vscode' });
    writeTranscript(live, path.join(dir, 'apps', 'web'), S(4), [t(27, 'Chạy test của web')], { title: 'Test của apps/web' });
    writeTranscript(live, dir, S(5), [t(75, '/clear')], { reply: false, title: 'Đăng nhập (sau /clear)' }); // no reply yet
    writeTranscript(live, dir, S(9), [t(76, '/usage')], { reply: false }); // nothing to name it by: hidden (decision 53)
    const plan = Array.from({ length: 25 }, (_, i) => t(240 + 25 - i, `Bước ${i + 1} của plan 03`));
    writeTranscript(live, dir, S(6), plan, { title: 'Plan 03: Projects + Conversations' });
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
async function atEveryWidth(label, scenario, { settle = true, colorScheme = 'dark', allowHttpErrors = [] } = {}) {
  const failures = [];
  for (const size of WIDTHS) {
    const ui = await openPage(browser, { ...size, colorScheme, allowHttpErrors });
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
    assert.equal(await ui.page.locator(`.conv[data-session="${S(9)}"]`).count(), 0, 'nothing to name it by');
    assert.equal(await ui.page.locator('.pd-tabs .count').innerText(), '7');
    // The newest one is chosen: its turns, latest at the bottom; tools by name; code as code
    await ui.page.locator('#conversation-pane .vhead .t', { hasText: 'Project page v4' }).waitFor();
    await ui.page.locator('#conversation-pane .msg.you').nth(1).waitFor();
    assert.deepEqual(await ui.page.locator('#conversation-pane .turn-note').allTextContents(), [
      '🔧 Read × 2 · Grep',
      '🔧 Edit × 2 · Bash',
    ]);
    const md = (sel) => ui.page.locator(`#conversation-pane .msg.ai .md ${sel}`);
    assert.match(await md('.md-code pre').innerText(), /^npm run check\nEXEC REPORTING_DB/);
    // A wide code block / table scrolls in its own box with the page's thin scrollbar (never the browser's default)
    assert.equal(await md('.md-code pre.thin-scroll').count(), 1, 'code block: thin scrollbar');
    assert.equal(await md('.md-table.thin-scroll').count(), 1, 'table: thin scrollbar');
    assert.ok(await md('.md-code pre').evaluate((el) => el.scrollWidth > el.clientWidth), 'the long line scrolls');
    assert.equal(await md('.md-lang').innerText(), 'bash');
    assert.deepEqual(await md('h4').allTextContents(), ['Cấu trúc', 'Lưu ý']);
    assert.deepEqual(await md('.md-table th').allTextContents(), ['Tab', 'Nội dung']);
    assert.equal(await md('.md-table td strong').first().innerText(), 'Conversations');
    assert.equal(await md('ul ul li').innerText(), 'kể cả điện thoại');
    assert.equal(await md('li code').nth(0).innerText(), '<div>', 'HTML in a reply stays text');
    assert.equal(await ui.page.locator('#conversation-pane [data-cmd="resume"]').count(), 1);
    assert.equal(await ui.page.locator('#conversation-pane .more').count(), 0, 'two turns: nothing older');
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
  await atEveryWidth(
    'conv-loading',
    async (ui) => {
      await ui.page.route('**/conversations?*', () => {}); // never answered: faded rows stay
      await visit(ui, id);
      await ui.page.locator('.conv-ghost').first().waitFor();
    },
    { settle: false },
  );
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

test('turns: older pages on top ("Xem cũ hơn"), no reply yet, an unknown format (still Tiếp tục), turns loading', async () => {
  const id = await seed('claude-account-dashboard');
  await atEveryWidth('conv-older', async (ui) => {
    await visit(ui, id);
    await ui.page.locator(`.conv[data-session="${S(6)}"]`).click();
    await ui.page.locator('#conversation-pane .msg.you', { hasText: 'Bước 25 của plan 03' }).waitFor();
    assert.equal(await ui.page.locator('#conversation-pane .msg.you').count(), 20, 'the latest 20 first');
    await ui.page.locator('#conversation-pane [data-cmd="older"]').click();
    await ui.page.locator('#conversation-pane .msg.you', { hasText: 'Bước 1 của plan 03' }).waitFor();
    assert.equal(await ui.page.locator('#conversation-pane .msg.you').count(), 25);
    assert.equal(await ui.page.locator('#conversation-pane [data-cmd="older"]').count(), 0);
  });
  await atEveryWidth('conv-no-reply', async (ui) => {
    await visit(ui, id);
    await ui.page.locator(`.conv[data-session="${S(5)}"]`).click();
    await ui.page.locator('#conversation-pane .turn-note', { hasText: 'Chưa có lượt nào' }).waitFor();
    assert.equal(await ui.page.locator('#conversation-pane [data-cmd="resume"]').count(), 0, 'no-reply: nothing to resume');
  });
  await atEveryWidth(
    'conv-unreadable',
    async (ui) => {
      await visit(ui, id);
      await ui.page.locator(`.conv[data-session="${S(8)}"]`).click();
      await ui.page.locator('#conversation-pane .turn-note', { hasText: 'Claude Code đổi định dạng' }).waitFor();
      assert.equal(await ui.page.locator('#conversation-pane [data-cmd="resume"]').count(), 1, 'resume never blocked (decision 50)');
    },
    { allowHttpErrors: [`/conversations/${S(8)}`] },
  );
  await atEveryWidth(
    'conv-turns-loading',
    async (ui) => {
      await ui.page.route('**/conversations/*-*', () => {}); // the turns never come: faded shapes stay
      await visit(ui, id);
      await ui.page.locator('#conversation-pane .turns[aria-busy="true"]').waitFor();
    },
    { settle: false },
  );
});

test('turns: Claude Code writes more while the owner reads older pages: they stay, and so does the place they read', async () => {
  const id = await seed('claude-account-dashboard');
  const ui = await openPage(browser, { ...WIDTHS[0], colorScheme: 'dark' });
  try {
    await visit(ui, id);
    await ui.page.locator(`.conv[data-session="${S(6)}"]`).click();
    await ui.page.locator('#conversation-pane .msg.you', { hasText: 'Bước 25 của plan 03' }).waitFor();
    await ui.page.locator('#conversation-pane [data-cmd="older"]').click();
    await ui.page.locator('#conversation-pane .msg.you', { hasText: 'Bước 1 của plan 03' }).waitFor();
    const box = ui.page.locator('#conversation-pane .turns');
    await box.evaluate((el) => (el.scrollTop = 0)); // reading the first steps
    // One more turn, appended the way Claude Code writes it (after the last line of the branch)
    const projects = path.join(sandbox.live.dir, 'projects');
    const file = fs
      .readdirSync(projects)
      .map((slug) => path.join(projects, slug, `${S(6)}.jsonl`))
      .find((f) => fs.existsSync(f));
    const at = new Date().toISOString();
    const base = { cwd: '', gitBranch: 'master', version: '2.1.304', entrypoint: 'cli', sessionId: S(6), isSidechain: false, timestamp: at };
    const usage = { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };
    const more = [
      { ...base, type: 'user', uuid: lineId(S(6), 'u25'), parentUuid: lineId(S(6), 'a24'), origin: { kind: 'human' }, message: { role: 'user', content: 'Bước 26 của plan 03' } },
      { ...base, type: 'assistant', uuid: lineId(S(6), 'a25'), parentUuid: lineId(S(6), 'u25'), message: { id: 'ma25', model: 'claude-haiku-5-5', content: [{ type: 'text', text: 'ok' }], usage } },
    ];
    fs.appendFileSync(file, more.map((l) => JSON.stringify(l)).join('\n') + '\n');
    // Back to the browser tab = a quiet refresh; the first one may still answer from the index while it reads the file
    const newTurn = ui.page.locator('#conversation-pane .msg.you', { hasText: 'Bước 26 của plan 03' });
    await waitFor(async () => {
      await ui.page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await ui.page.waitForTimeout(300);
      return (await newTurn.count()) === 1;
    }, 'the new turn shows');
    assert.equal(await ui.page.locator('#conversation-pane .msg.you').count(), 26, 'the older page is still there');
    assert.ok((await box.evaluate((el) => el.scrollTop)) < 50, 'still at the first steps, not thrown to the bottom');
  } finally {
    await ui.close();
  }
});

test('Tiếp tục a conversation running in a terminal asks (Vẫn mở / ⑂ Mở bản sao); a background one only offers a copy', async () => {
  const id = await seed('claude-account-dashboard');
  await atEveryWidth(
    'conv-running',
    async (ui) => {
      await visit(ui, id);
      await ui.page.locator('#conversation-pane .vhead .t', { hasText: 'Project page v4' }).waitFor();
      await ui.page.locator('#conversation-pane [data-cmd="resume"]').click();
      await ui.page.locator('#running-dialog[open] [data-cmd="open"]').waitFor();
    },
    { allowHttpErrors: ['/launch'] },
  );
  await atEveryWidth(
    'conv-running-background',
    async (ui) => {
      await ui.page.route('**/launch', (route) =>
        route.fulfill({
          status: 409,
          json: { code: 'CONVERSATION_RUNNING_BACKGROUND', error: 'Conversation này đang chạy nền: chỉ mở được bản sao.' },
        }),
      );
      await visit(ui, id);
      await ui.page.locator('#conversation-pane .vhead .t', { hasText: 'Project page v4' }).waitFor();
      await ui.page.locator('#conversation-pane [data-cmd="resume"]').click();
      await ui.page.locator('#running-dialog[open] [data-cmd="fork"]').waitFor();
      assert.equal(await ui.page.locator('#running-dialog [data-cmd="open"]').count(), 0, 'background: only a copy');
    },
    { allowHttpErrors: ['/launch'] },
  );
});

test('clicks: ▶ Tiếp tục / ⑂ Bản sao open the chosen conversation; the running popup answers open anyway / a copy / cancel', async () => {
  const id = await seed('claude-account-dashboard');
  const ui = await openPage(browser, { width: 1366, height: 900, allowHttpErrors: ['/launch'] });
  const pane = (sel) => ui.page.locator(`#conversation-pane ${sel}`);
  const opened = () => app.opened.at(-1).session;
  try {
    await visit(ui, id);
    await ui.page.locator(`.conv[data-session="${S(6)}"]`).click();
    await pane('.vhead .t').filter({ hasText: 'Plan 03' }).waitFor();
    let launched = app.opened.length;
    await pane('[data-cmd="resume"]').click();
    await ui.page.locator('#toast.show', { hasText: 'Tiếp tục conversation · Claude dashboard' }).waitFor();
    assert.deepEqual([app.opened.length, opened()], [launched + 1, { kind: 'resume', sessionId: S(6) }]);
    await pane('[data-cmd="fork"]').click();
    await ui.page.locator('#toast.show', { hasText: 'Bản sao conversation' }).waitFor();
    assert.deepEqual([opened().kind, opened().sessionId], ['fork', S(6)]);

    // Running in a terminal (claude agents --json says so): the server asks, the owner answers
    await ui.page.locator(`.conv[data-session="${S(1)}"]`).click();
    await pane('.vhead .t').filter({ hasText: 'Project page v4' }).waitFor();
    launched = app.opened.length;
    await pane('[data-cmd="resume"]').click();
    await ui.page.locator('#running-dialog[open] [data-cmd="cancel"]').click();
    await ui.page.locator('#running-dialog[open]').waitFor({ state: 'detached' });
    assert.equal(app.opened.length, launched, 'Huỷ opens nothing');
    await pane('[data-cmd="resume"]').click();
    await ui.page.locator('#running-dialog[open] [data-cmd="open"]').click();
    await waitFor(() => app.opened.length === launched + 1, 'opened anyway');
    assert.deepEqual(opened(), { kind: 'resume', sessionId: S(1) });
    await pane('[data-cmd="resume"]').click();
    await ui.page.locator('#running-dialog[open] [data-cmd="fork"]').click();
    await waitFor(() => app.opened.length === launched + 2, 'a copy opened');
    assert.deepEqual([opened().kind, opened().sessionId], ['fork', S(1)]);
    assert.deepEqual(ui.errors, []);
  } finally {
    await ui.close();
  }
});

// plans/09 matrix T8: "⑂ Rẽ nhánh từ đây" under every turn but the last; the popup (at every width); then real clicks:
// Huỷ makes nothing, confirming opens the NEW conversation (the real Agent SDK writes it in the sandbox home), which is
// chosen in the list with its origin line, and the origin line goes back to the original.
test('turn branch: the button under each turn but the last, the popup at every width', async () => {
  const id = await seed('claude-account-dashboard');
  await atEveryWidth('conv-turn-branch-button', async (ui) => {
    await visit(ui, id);
    await ui.page.locator(`.conv[data-session="${S(1)}"]`).click();
    await ui.page.locator('#conversation-pane .msg.you', { hasText: 'Thêm tab Harness' }).waitFor();
    await ui.page.locator('#conversation-pane [data-cmd="turn-branch"]').scrollIntoViewIfNeeded();
    await ui.page.locator('#conversation-pane [data-cmd="turn-branch"]').hover();
  });
  await atEveryWidth('conv-turn-branch', async (ui) => {
    await visit(ui, id);
    await ui.page.locator(`.conv[data-session="${S(1)}"]`).click();
    await ui.page.locator('#conversation-pane .msg.you', { hasText: 'Thêm tab Harness' }).waitFor();
    assert.equal(await ui.page.locator('#conversation-pane [data-cmd="turn-branch"]').count(), 1, '2 turns: only the first');
    assert.equal(await ui.page.locator('#conversation-pane [data-cmd="turn-branch"]').getAttribute('data-turn'), '0');
    await ui.page.locator('#conversation-pane [data-cmd="turn-branch"]').click();
    await ui.page.locator('#turn-branch-dialog[open]').waitFor();
    assert.equal(await ui.page.locator('#tb-title').innerText(), 'Rẽ nhánh sau lượt 1?');
    assert.match(await ui.page.locator('#turn-branch-dialog').innerText(), /giữ lượt 1, bỏ 1 lượt sau/);
  });
});

test('clicks: ⑂ Rẽ nhánh từ đây — Huỷ makes nothing; confirming opens a new conversation, chosen, with where it came from', async () => {
  const id = await seed('claude-account-dashboard');
  const ui = await openPage(browser, { width: 1366, height: 900 });
  const pane = (sel) => ui.page.locator(`#conversation-pane ${sel}`);
  try {
    await visit(ui, id);
    await ui.page.locator(`.conv[data-session="${S(1)}"]`).click();
    await pane('.msg.you').filter({ hasText: 'Thêm tab Harness' }).waitFor();
    const launched = app.opened.length;
    await pane('[data-cmd="turn-branch"]').click();
    await ui.page.locator('#turn-branch-dialog[open] [data-cmd="cancel"]').click();
    await ui.page.locator('#turn-branch-dialog[open]').waitFor({ state: 'detached' });
    assert.equal(app.opened.length, launched, 'Huỷ opens nothing');

    await pane('[data-cmd="turn-branch"]').click();
    await ui.page.locator('#turn-branch-dialog[open] [data-cmd="turn-branch-confirm"]').click();
    await ui.page.locator('#toast.show', { hasText: 'Nhánh rẽ từ một lượt' }).waitFor();
    const opened = app.opened.at(-1).session;
    assert.equal(opened.kind, 'resume');
    assert.notEqual(opened.sessionId, S(1));
    // The new one is chosen: turn 1 only, and where it came from
    await pane('.turn-origin').filter({ hasText: '⑂ Rẽ nhánh từ «Project page v4' }).waitFor({ timeout: 15_000 });
    assert.equal(await ui.page.locator(`.conv[data-session="${opened.sessionId}"]`).getAttribute('aria-selected'), 'true', 'chosen in the list');
    assert.deepEqual(await pane('.msg.you').allInnerTexts(), ['Làm trang project v4']);
    await ui.check('conv-turn-branch-made-desktop');
    await pane('.turn-origin').click();
    await pane('.msg.you').filter({ hasText: 'Thêm tab Harness' }).waitFor();
    assert.deepEqual(ui.errors, []);
  } finally {
    await ui.close();
  }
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
    assert.equal(
      (await ui.page.evaluate(auditLayout)).some((p) => wide.test(p)),
      false,
    );
    await ui.page.locator('.pd-work').evaluate((el) => (el.style.width = '1400px'));
    assert.ok(
      (await ui.page.evaluate(auditLayout)).some((p) => wide.test(p)),
      'red when wider than 1200px',
    );
    await ui.page.locator('.pd-work').evaluate((el) => ((el.style.width = ''), (el.style.marginLeft = '60px')));
    assert.ok(
      (await ui.page.evaluate(auditLayout)).some((p) => wide.test(p)),
      'red when off centre',
    );
    await ui.page.locator('.pd-work').evaluate((el) => ((el.style.marginLeft = ''), (el.style.width = '')));
    await ui.page.locator('.topbar').evaluate((el) => (el.style.width = '1150px')); // the wide block's exception covers only itself
    const others = await ui.page.evaluate(auditLayout);
    assert.ok(
      others.some((p) => /wider than the page column: header/.test(p)) && others.some((p) => /content wider than its box/.test(p)),
      others.join('\n'),
    );
    await ui.page.locator('.topbar').evaluate((el) => (el.style.width = ''));
    await ui.page.locator('.pd-work').evaluate((el) => (el.removeAttribute('data-wide'), (el.style.width = '1150px')));
    assert.ok(
      (await ui.page.evaluate(auditLayout)).some((p) => /wider than the page column/.test(p)),
      'red without data-wide',
    );
  } finally {
    await ui.close();
  }
});
