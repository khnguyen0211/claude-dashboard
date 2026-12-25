// The Accounts page's popups and states, end to end on the real server and API (sandbox home + fake `claude`): connecting an account
// with a web login, a duplicate refused, the figures read again, a blocked switch, last visit's figures, no server. The
// other account commands: actions.ui.js. Not covered: anything behind Windows Hello (delete), driven by the API tests.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Sandbox } from '../support/sandbox.js';
import { WIDTHS, launchBrowser, openPage } from './support/ui-browser.js';

const sandbox = new Sandbox().activate();
const { startTestServer, fakeSessionManager, claudeProcess } = await import('../support/test-server.js');
let app;
let browser;
let base;

before(async () => {
  app = await startTestServer({ sessionManager: fakeSessionManager([claudeProcess(4100)]) });
  base = `http://localhost:${app.port}`;
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  await app.close();
  sandbox.dispose();
});

const ACTIVE = { id: 'a', uuid: 'uuid-a', email: 'active@x.com', active: true };
const READY = { id: 'b', uuid: 'uuid-b', email: 'ready@x.com' };
const toast = (ui, text) => ui.page.locator('#toast.show', { hasText: text }).waitFor();

async function on(url, scenario, options = {}) {
  const ui = await openPage(browser, { width: 1366, height: 900, ...options });
  try {
    await ui.page.goto(`${base}${url}`);
    await scenario(ui);
  } finally {
    await ui.close();
  }
}

/** Every width at once; every failure is reported. */
async function atEveryWidth(label, url, scenario, options = {}) {
  const results = await Promise.allSettled(WIDTHS.map((size) => on(url, async (ui) => (await scenario(ui), ui.check(`${label}-${size.name}`)), { ...size, ...options })));
  const failures = results.filter((r) => r.status === 'rejected').map((r) => r.reason.message);
  if (failures.length) throw new Error(failures.join('\n'));
}

test('connect popup: web login of a new account, then Lưu adds it and shows it', async () => {
  sandbox.seed([ACTIVE]);
  process.env.FAKE_CLAUDE_LOGIN_AS = 'uuid-n|new@x.com';
  try {
    await on('/manage/accounts/', async (ui) => {
      await ui.page.locator('#connect').click();
      await ui.page.locator('#connect-login-btn').click();
      // The fake `claude auth login` succeeds at once; the popup polls, reads the profile, enables Lưu
      await ui.page.locator('#connect-save:not([disabled])').waitFor({ timeout: 15_000 });
      await ui.page.locator('#connect-profile', { hasText: 'new@x.com' }).waitFor();
      await ui.check('connect-ready-to-save');
      await ui.page.locator('#connect-save').click();
      await toast(ui, 'Đã thêm new@x.com');
      await ui.page.locator('.sets .hd-who', { hasText: 'new@x.com' }).waitFor();
      assert.equal(sandbox.savedAccounts().filter((a) => !a.draft).length, 2);
    });
  } finally {
    delete process.env.FAKE_CLAUDE_LOGIN_AS;
  }
});

test('a duplicate login is refused in the connect popup, and closing it discards the draft', async () => {
  sandbox.seed([ACTIVE]);
  process.env.FAKE_CLAUDE_LOGIN_AS = 'uuid-a|active@x.com';
  try {
    await on('/manage/accounts/', async (ui) => {
      await ui.page.locator('#connect').click();
      await ui.page.locator('#connect-login-btn').click();
      await ui.page.locator('#connect-status.error', { hasText: 'đã có trong dashboard' }).waitFor({ timeout: 15_000 });
      assert.equal(await ui.page.locator('#connect-save').isDisabled(), true);
      await ui.page.locator('#connect-cancel').click();
      await ui.page.waitForFunction(() => !document.querySelector('#connect-dialog[open]'));
      await ui.page.waitForLoadState('networkidle');
      assert.deepEqual(sandbox.savedAccounts().map((a) => a.id), ['a'], 'draft discarded');
    });
  } finally {
    delete process.env.FAKE_CLAUDE_LOGIN_AS;
  }
});

test('↻ in the bar: limits read again past the server cache AND token usage', async () => {
  sandbox.seed([ACTIVE]);
  await on('/manage/', async (ui) => {
    await ui.page.locator('.cur .lm:not(.is-ghost)').first().waitFor();
    const usageRuns = () => sandbox.claudeCalls().filter((c) => c.args[0] === '-p' && c.args[1] === '/usage').length;
    const before = usageRuns();
    const limits = ui.page.waitForRequest((r) => /\/api\/accounts\/a\/limits\?fresh=1$/.test(r.url()));
    const usage = ui.page.waitForRequest((r) => /\/api\/accounts\/a\/usage$/.test(r.url()));
    await ui.page.locator('#refresh').click();
    await Promise.all([limits, usage]);
    await ui.page.locator('#refresh:not([disabled])').waitFor();
    assert.equal(await ui.page.locator('.cur .is-stale').count(), 0, 'fresh figures in, no longer dimmed');
    assert.equal(usageRuns(), before + 1, 'Claude was asked again (not the 90s cache)');
  });
});

test('a Claude Code format that blocks the switch: the banner says so on Tổng quan and Accounts, at every width', async () => {
  sandbox.seed([ACTIVE, READY]);
  sandbox.writeFile(sandbox.vault('b').credentialsFile, { somethingNew: true });
  for (const [label, url] of [['blocked-overview', '/manage/'], ['blocked-accounts', '/manage/accounts/']])
    await atEveryWidth(label, url, (ui) => ui.page.locator('#compat-banner', { hasText: 'Switch đang bị khoá' }).waitFor());
});

test("later visit: the last visit's real figures at once, dimmed, with their time, while Claude answers", async () => {
  sandbox.seed([ACTIVE, READY]);
  const report = (session, week) => ({
    fetchedAt: new Date(2026, 9, 10, 8, 5).toISOString(),
    raw: '',
    note: '',
    limits: [
      { label: 'Current session', kind: 'session', scope: null, percent: session, resetsText: null, resetsAt: null },
      { label: 'Current week (all models)', kind: 'week', scope: 'all models', percent: week, resetsText: null, resetsAt: null },
    ],
  });
  const lastVisit = { 'lastKnownFigures.v1': { limits: { a: report(40, 85), b: report(5, 30) }, usage: {}, savedAt: Date.now() } };
  await atEveryWidth('last-visit', '/manage/', async (ui) => {
    await ui.page.route('**/api/accounts/*/limits*', () => {}); // never answers
    await ui.page.reload();
    await ui.page.locator('.cur .lms.is-stale', { hasText: '40%' }).waitFor();
    if ((await ui.page.viewportSize()).width > 1100) await ui.page.locator('.ad-read', { hasText: 'Số liệu lúc 08:05, đang cập nhật' }).waitFor();
  }, { localStorage: lastVisit });
});

test('server unreachable: said on the page instead of breaking', async () => {
  sandbox.seed([ACTIVE]);
  await atEveryWidth('server-unreachable', '/manage/', async (ui) => {
    await ui.page.evaluate(() => sessionStorage.clear());
    await ui.page.route('**/api/**', (route) => route.abort('connectionrefused'));
    await ui.page.addInitScript(() => sessionStorage.clear());
    await ui.page.reload();
    await ui.page.locator('[role="alert"]', { hasText: 'Không kết nối được server' }).waitFor();
    ui.errors.length = 0; // the refused requests are the scenario
  });
});

test('many accounts: the list scrolls, the page holds', async () => {
  sandbox.seed([ACTIVE, ...Array.from({ length: 9 }, (_, i) => ({ id: `m${i}`, uuid: `uuid-m${i}`, email: `account.${i}@example.com` }))]);
  for (const [label, url] of [['many-overview', '/manage/'], ['many-accounts', '/manage/accounts/'], ['many-home', '/']])
    await atEveryWidth(label, url, (ui) => ui.page.waitForLoadState('networkidle'));
});
