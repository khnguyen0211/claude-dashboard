// The dashboard's buttons really work in a browser, end to end on the real server and API (sandbox home +
// fake `claude`): every account command of the ActionRegistry, the connect popup with a web login, the
// handbook widgets. The layout tests only open things; these click through them and check what changed
// on screen and on disk. Not covered here: anything behind Windows Hello (delete, project memory on/off),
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

const row = (ui, id) => ui.page.locator(`details[data-id="${id}"]`);
const toast = (ui, text) => ui.page.locator('#toast.show', { hasText: text }).waitFor();

test('row commands: start a usage window, open Claude in a terminal, switch the machine, log out', async () => {
  sandbox.seed([ACTIVE, READY]);
  const ui = await dashboard(['a', 'b']);
  try {
    // ⚡ Bắt đầu phiên (ready only): runs `claude -p` in b's vault, then the row shows when
    await row(ui, 'b').locator('.btn-activate').click();
    await toast(ui, 'Đã bắt đầu phiên usage của ready@x.com');
    await row(ui, 'b').locator('dd', { hasText: 'hôm nay' }).waitFor();

    // Mở Claude (active only), in the working folder of the top bar
    await ui.page.locator('#cwd').fill(sandbox.home);
    await row(ui, 'a').locator('button[data-act="run"]').click();
    await toast(ui, 'Đã mở terminal tại');
    assert.deepEqual(terminals.at(-1), { id: 'a', mode: 'run', cwd: sandbox.home });

    // ⇄ Dùng account này: lists the process it closes, then switches the whole machine
    await row(ui, 'b').locator('.btn-switch').click();
    await ui.page.locator('#switch-dialog[open] #sw-sessions li').first().waitFor();
    await ui.page.locator('#sw-confirm').click();
    await toast(ui, 'Đã chuyển sang ready@x.com');
    await row(ui, 'b').locator('.badge', { hasText: 'ĐANG DÙNG' }).waitFor();
    assert.equal(readJson(sandbox.live.stateFile).oauthAccount.accountUuid, 'uuid-b');
    // The buttons follow the new states: a is ready now (switch back offered), b is active
    await row(ui, 'a').locator('.btn-switch').waitFor();
    assert.equal(await row(ui, 'b').locator('.btn-switch').count(), 0);

    // Đăng xuất (asks first): a loses its token, the row offers a reconnect instead
    ui.page.once('dialog', (d) => d.accept());
    await row(ui, 'a').locator('.acc-body button[data-act="logout"]').click();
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
    const added = ui.page.locator('details.acc[open]', { hasText: 'new@x.com' });
    await added.waitFor();
    assert.equal(readJson(sandbox.accountsFile).filter((a) => !a.draft).length, 2);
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
      readJson(sandbox.accountsFile).map((a) => a.id),
      ['a'],
      'draft discarded',
    );
  } finally {
    delete process.env.FAKE_CLAUDE_LOGIN_AS;
    await ui.close();
  }
});

test('handbook widgets: the setup map opens a box, the mechanisms table opens a row', async () => {
  sandbox.seed([ACTIVE, READY]);
  const ui = await openPage(browser, { width: 1366, height: 900 });
  try {
    await ui.page.goto(`${base}/manage/handbook.html?p=01-buc-tranh-tong-quan`);
    await ui.page.locator('.sm-diagram').waitFor();
    await ui.page.locator('.sm-box[data-ref="global"] .sm-box-head').click();
    await ui.page.locator('.sm-panel:not([hidden]) .sm-title', { hasText: 'Global' }).waitFor();
    await ui.page.locator('[data-mode="mechanism"]').click();
    await ui.page.locator('.sm-legend .sm-key[data-mech="always"]').waitFor();
    await ui.check('actions-setup-map-open');

    await ui.page.goto(`${base}/manage/handbook.html?p=02-co-che-tung-thanh-phan`);
    await ui.page.locator('.mech-row[data-key="skills"]').click();
    await ui.page.locator('.mech-detail .mech-machine ul').waitFor();
    await ui.check('actions-mechanisms-open');
  } finally {
    await ui.close();
  }
});
