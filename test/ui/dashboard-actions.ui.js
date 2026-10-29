// The dashboard's buttons really work in a browser, end to end on the real server and API (sandbox home +
// fake `claude`): every account command of the ActionRegistry and the connect popup with a web login.
// The layout tests only open things; these click through them and check what changed on screen and on disk. Not covered here: anything behind Windows Hello (delete, project memory on/off),
// which the API characterization tests drive with a fake step-up.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Sandbox, readJson } from '../support/sandbox.js';
import { launchBrowser, openPage } from './support/ui-browser.js';

const sandbox = new Sandbox().activate();
const { startTestServer, fakeSessionManager, claudeProcess } = await import('../support/test-server.js');
let app;
let browser;
let base;
const terminals = [];

before(async () => {
  app = await startTestServer({ sessionManager: fakeSessionManager([claudeProcess(4100)]), terminals });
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

async function dashboard(expanded = []) {
  const ui = await openPage(browser, { width: 1366, height: 900, localStorage: { openAccounts: expanded } });
  await ui.page.goto(`${base}/manage/`);
  await ui.page.waitForLoadState('networkidle');
  return ui;
}

const row = (ui, id) => ui.page.locator(`[data-account="${id}"]`);
const toast = (ui, text) => ui.page.locator('#toast.show', { hasText: text }).waitFor();

test('row commands: start a usage window, open Claude in a terminal, switch the machine, log out', async () => {
  sandbox.seed([ACTIVE, READY]);
  const ui = await dashboard(['a', 'b']);
  try {
    // ⚡ Bắt đầu phiên (ready only): runs `claude -p` in b's vault, then the row shows when
    await row(ui, 'b').locator('.btn-activate').click();
    await toast(ui, 'Đã bắt đầu phiên usage của ready@x.com');
    await row(ui, 'b').locator('dd', { hasText: 'hôm nay' }).waitFor();

    // Mở Claude (active only), in the working folder of the active account's panel (plan 08: moved from the top bar)
    await ui.page.locator('.hero #cwd').fill(sandbox.home);
    await row(ui, 'a').locator('button[data-act="run"]').click();
    await toast(ui, 'Đã mở terminal tại');
    assert.deepEqual(terminals.at(-1), { id: 'a', mode: 'run', cwd: sandbox.home });
    await ui.page.reload();
    assert.equal(await ui.page.locator('.hero #cwd').inputValue(), sandbox.home, 'the folder is remembered');

    // ⇄ Dùng account này: lists the process it closes, then switches the whole machine
    await row(ui, 'b').locator('.btn-switch').click();
    await ui.page.locator('#switch-dialog[open] #sw-sessions li').first().waitFor();
    await ui.page.locator('#sw-confirm').click();
    await toast(ui, 'Đã chuyển sang ready@x.com');
    await ui.page.locator('.hero[data-account="b"] .eyebrow', { hasText: 'Đang dùng cho cả máy' }).waitFor();
    assert.equal(readJson(sandbox.live.stateFile).oauthAccount.accountUuid, 'uuid-b');
    // The buttons follow the new states: a is ready now (switch back offered), b is active
    await row(ui, 'a').locator('.btn-switch').waitFor();
    assert.equal(await row(ui, 'b').locator('.btn-switch').count(), 0);

    // Đăng xuất (asks first): a loses its token, the row offers a reconnect instead
    ui.page.once('dialog', (d) => d.accept());
    await row(ui, 'a').locator('button[data-act="logout"]').click();
    await toast(ui, 'Đã đăng xuất');
    await row(ui, 'a').locator('.badge', { hasText: 'Mất kết nối' }).waitFor();
    await row(ui, 'a').locator('button[data-act="login-web"]').waitFor();
    await ui.check('actions-after-logout');
  } finally {
    await ui.close();
  }
});

test('connect popup: web login of a new account, then Lưu adds it expanded', async () => {
  sandbox.seed([ACTIVE]);
  process.env.FAKE_CLAUDE_LOGIN_AS = 'uuid-n|new@x.com';
  const ui = await dashboard();
  try {
    await ui.page.locator('#connect').click();
    await ui.page.locator('#connect-login-btn').click();
    // The fake `claude auth login` succeeds at once; the popup polls, reads the profile, enables Lưu
    await ui.page.locator('#connect-save:not([disabled])').waitFor({ timeout: 15_000 });
    await ui.page.locator('#connect-profile', { hasText: 'new@x.com' }).waitFor();
    await ui.check('actions-connect-ready-to-save');
    await ui.page.locator('#connect-save').click();
    await toast(ui, 'Đã thêm new@x.com');
    const added = ui.page.locator('.acc-card.is-open', { hasText: 'new@x.com' });
    await added.waitFor();
    assert.equal(sandbox.savedAccounts().filter((a) => !a.draft).length, 2);
  } finally {
    delete process.env.FAKE_CLAUDE_LOGIN_AS;
    await ui.close();
  }
});

test('a duplicate login is refused in the connect popup, and closing it discards the draft', async () => {
  sandbox.seed([ACTIVE]);
  process.env.FAKE_CLAUDE_LOGIN_AS = 'uuid-a|active@x.com';
  const ui = await dashboard();
  try {
    await ui.page.locator('#connect').click();
    await ui.page.locator('#connect-login-btn').click();
    await ui.page.locator('#connect-status.error', { hasText: 'đã có trong dashboard' }).waitFor({ timeout: 15_000 });
    assert.equal(await ui.page.locator('#connect-save').isDisabled(), true);
    await ui.page.locator('#connect-cancel').click();
    await ui.page.waitForFunction(() => !document.querySelector('#connect-dialog[open]'));
    await ui.page.waitForLoadState('networkidle');
    assert.deepEqual(
      sandbox.savedAccounts().map((a) => a.id),
      ['a'],
      'draft discarded',
    );
  } finally {
    delete process.env.FAKE_CLAUDE_LOGIN_AS;
    await ui.close();
  }
});

test('↻ of the active account: limits read again past the server cache AND token usage, from one button', async () => {
  sandbox.seed([ACTIVE, READY]);
  const ui = await dashboard();
  try {
    await ui.page.locator('.hero .gauge').first().waitFor();
    const usageRuns = () => sandbox.claudeCalls().filter((c) => c.args[0] === '-p' && c.args[1] === '/usage').length;
    const before = usageRuns();
    const limits = ui.page.waitForRequest((r) => /\/api\/accounts\/a\/limits\?fresh=1$/.test(r.url()));
    const usage = ui.page.waitForRequest((r) => /\/api\/accounts\/a\/usage$/.test(r.url()));
    await ui.page.locator('.hero button[data-act="refresh-figures"]').click();
    await Promise.all([limits, usage]);
    await ui.page.locator('.hero .updating').waitFor({ state: 'detached' }); // fresh figures in, no longer dimmed
    assert.equal(usageRuns(), before + 1, 'Claude was asked again (not the 90s cache)');
    assert.equal(await ui.page.locator('button[data-act="refresh-figures"]').count(), 1, 'one button for both');
    await ui.check('actions-refresh-figures');
  } finally {
    await ui.close();
  }
});
