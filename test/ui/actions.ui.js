// Plan 11 row 9: real clicks and keys, end to end on the real server (sandbox home + fake `claude`, fake terminal and
// process list) — switch the machine from the overview, account commands, conversations table, menu, keyboard, the look keys
// and what the tab keeps between two pages.
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { ACCOUNTS, S, USAGE, seedDay } from './support/seed.js';
import { Sandbox, readJson } from '../support/sandbox.js';

process.env.FAKE_CLAUDE_USAGE = USAGE;
const { launchBrowser, openPage } = await import('./support/ui-browser.js');
const sandbox = new Sandbox().activate();
const { startTestServer, fakeSessionManager, claudeProcess } = await import('../support/test-server.js');
const opened = [];
const openedFiles = [];
const sessionManager = fakeSessionManager();
let app;
let browser;
let base;
let ids;

before(async () => {
  app = await startTestServer({ sessionManager, opened, openedFiles });
  base = `http://localhost:${app.port}`;
  browser = await launchBrowser();
});
beforeEach(async () => {
  Object.assign(sessionManager, { processes: [claudeProcess(4100)], agents: [], terminated: [] });
  ids = await seedDay(app, sandbox, [ACCOUNTS.active, ACCOUNTS.ready, ACCOUNTS.disconnected]);
});
after(async () => {
  await browser?.close();
  await app.close();
  sandbox.dispose();
});

const toast = (ui, text) => ui.page.locator('#toast.show', { hasText: text }).waitFor();

/** Opens `url`, runs `scenario`, fails on any console error / failed request / broken layout at the end. */
async function on(url, label, scenario, options = {}) {
  const ui = await openPage(browser, { colorScheme: 'light', ...options });
  try {
    await ui.page.goto(`${base}${url}`);
    await ui.page.waitForLoadState('networkidle');
    await scenario(ui);
    await ui.check(`actions-${label}`);
  } finally {
    await ui.close();
  }
}

test('overview: "Dùng" lists what closes, switches the whole machine, and the menu follows', () =>
  on('/manage/', 'after-switch', async (ui) => {
    await ui.page.locator('tr[data-account="b"] .btn-switch').click();
    await ui.page.locator('#switch-dialog[open] #sw-sessions li').first().waitFor();
    assert.deepEqual(await ui.page.locator('#switch-dialog .sw > span').allTextContents(), [ACCOUNTS.active.email, ACCOUNTS.ready.email]);
    await ui.page.locator('#sw-confirm').click();
    await toast(ui, `Đã chuyển sang ${ACCOUNTS.ready.email}`);
    await ui.page.locator('.now a', { hasText: ACCOUNTS.ready.email }).waitFor();
    await ui.page.locator('.cur[data-account="b"]').waitFor();
    await ui.page.locator('tr[data-account="a"] .btn-switch').waitFor();
    assert.equal(readJson(sandbox.live.stateFile).oauthAccount.accountUuid, 'uuid-b');
  }));

test('T1: a claude in an unknown place is listed apart, with its place, and closed only when ticked (decision 97)', async () => {
  const stranger = { ...claudeProcess(5151), ExecutablePath: 'D:\\tools\\a-folder-with-a-rather-long-name\\another-one\\claude.exe' };
  for (const [name, ticks, closed] of [['kept', false, [4100]], ['ticked', true, [4100, 5151]]]) {
    Object.assign(sessionManager, { processes: [claudeProcess(4100), stranger], terminated: [] });
    await seedDay(app, sandbox, [ACCOUNTS.active, ACCOUNTS.ready]);
    await on('/manage/', `stranger-${name}`, async (ui) => {
      await ui.page.locator('tr[data-account="b"] .btn-switch').click();
      const box = ui.page.locator('#sw-strangers input[data-pid="5151"]');
      await box.waitFor();
      assert.equal(await ui.page.locator('#sw-sessions li').count(), 1, 'only what is known to be Claude Code is in the list to close');
      assert.equal(await box.isChecked(), false, 'never closed by itself');
      for (const width of [1366, 390]) {
        await ui.page.setViewportSize({ width, height: 844 });
        await ui.check(`switch-stranger-${name}-${width}`);
      }
      if (ticks) await box.check();
      await ui.page.locator('#sw-confirm').click();
      await toast(ui, `Đã chuyển sang ${ACCOUNTS.ready.email}`);
    });
    assert.deepEqual(sessionManager.terminated.map((s) => s.pid).sort(), closed);
  }
});

test('C1, C2: "Resume" on a conversation that runs asks right there, on the overview and in Projects; the chosen account is kept', async () => {
  Object.assign(sessionManager, { agents: [{ pid: 4100, sessionId: S(3), kind: 'interactive' }] });
  const isRunning = async () => (await app.get(`/api/projects/${ids['sample-app']}/conversations`)).body.items.find((c) => c.sessionId === S(3))?.running;
  for (let i = 0; i < 40 && !(await isRunning()); i++) await new Promise((r) => setTimeout(r, 200)); // the server keeps its list for 5 s
  for (const url of ['/manage/', '/manage/projects/']) {
    await on(url, `resume-running-${url === '/manage/' ? 'overview' : 'projects'}`, async (ui) => {
      const { page } = ui;
      const row = page.locator(`tr[data-session="${S(3)}"]`).first();
      const [resume, asking] = [row.locator('[data-cmd="resume"]'), page.locator('#running-dialog[open]')];
      const [before, address] = [opened.length, page.url()];
      const choose = async (account) => {
        await resume.click();
        await page.locator(`#launch-dialog[open] [data-account="${account}"]`).click();
        await page.locator('#la-open').click();
        await asking.waitFor();
      };
      await choose('a');
      ui.errors.length = 0; // the 409 is what the question is about
      await ui.check(`resume-running-asked-${url === '/manage/' ? 'overview' : 'projects'}`);
      await asking.locator('[data-cmd="cancel"]').click();
      await asking.waitFor({ state: 'detached' });
      assert.deepEqual([opened.length, page.url()], [before, address], 'cancelled: nothing opened, still the same page');
      await choose('b');
      await asking.locator('[data-cmd="open"]').click();
      await toast(ui, ACCOUNTS.ready.email);
      assert.deepEqual([opened.at(-1).session, opened.at(-1).target.id], [{ kind: 'resume', sessionId: S(3) }, 'b']);
      await choose('b');
      await page.keyboard.press('Escape');
      await asking.waitFor({ state: 'detached' });
      await choose('a');
      await asking.locator('[data-cmd="fork"]').click();
      await toast(ui, 'Bản sao');
      assert.deepEqual([opened.at(-1).session.kind, opened.at(-1).target.id, opened.length], ['fork', 'a', before + 2]);
      assert.equal(await resume.isEnabled(), true);
      ui.errors.length = 0; // the 409 is what the question is about
    });
  }
});

test('R6: a second conversation that runs is resumed before the first answer came: its question stays, and is answered', async () => {
  Object.assign(sessionManager, { processes: [claudeProcess(4100), claudeProcess(4101)], agents: [S(3), S(1)].map((sessionId, i) => ({ pid: 4100 + i, sessionId, kind: 'interactive' })) });
  await seedDay(app, sandbox, [ACCOUNTS.active]); // one account: which one is not asked
  const runs = async () => (await app.get(`/api/projects/${(await app.get('/api/projects')).body.find((p) => p.name === 'sample-app').id}/conversations`)).body.items.filter((c) => c.running).length;
  for (let i = 0; i < 40 && (await runs()) < 2; i++) await new Promise((r) => setTimeout(r, 200));
  await on('/manage/projects/', 'two-questions', async (ui) => {
    const { page } = ui;
    const answers = []; // each question to the server waits until the test lets it through
    await page.route('**/launch', async (r) => (await new Promise((resolve) => answers.push(resolve)), r.continue()));
    for (const [n, sid] of [S(3), S(1)].entries()) {
      await page.locator(`tr[data-session="${sid}"] [data-cmd="resume"]`).first().click();
      for (let i = 0; i < 50 && answers.length <= n; i++) await page.waitForTimeout(50);
    }
    answers[0]();
    await page.locator('#running-dialog[open]').waitFor();
    answers[1]();
    await page.waitForTimeout(600); // the second answer closes and opens the dialog: whatever goes wrong has gone wrong by now
    await page.unroute('**/launch');
    await page.locator('#running-dialog[open] [data-cmd="open"]').click({ timeout: 3000 });
    await toast(ui, 'Tiếp tục');
    ui.errors.length = 0;
  });
});

test('LOGOUT: the account in use with sessions running: how many, then the owner says yes or no (decision 96)', () =>
  on('/manage/accounts/', 'logout-active', async (ui) => {
    const asked = [];
    let last = false;
    ui.page.on('dialog', (d) => (asked.push(d.message()), asked.length % 2 === 0 && !last ? d.dismiss() : d.accept()));
    await ui.page.locator('.sets[data-account="a"] [data-act="logout"]').click();
    await ui.page.waitForFunction(() => !document.querySelector('[data-act="logout"][disabled]'));
    assert.match(asked[1], /Đang có 1 session Claude Code[\s\S]*Vẫn đăng xuất\?/);
    await ui.page.locator('.sets[data-account="a"] .stt.is-active').waitFor(); // said no: still in use
    last = true;
    await ui.page.locator('.sets[data-account="a"] [data-act="logout"]').click();
    await toast(ui, 'Đã đăng xuất');
    ui.errors.length = 0; // the 409 that carries the question
  }));

test('"Cần chú ý" lists the full week, the lost token and the missing folder, each leading to where it is fixed', () =>
  on('/manage/', 'attention', async (ui) => {
    const keys = await ui.page.locator('[data-attention]').evaluateAll((els) => els.map((e) => e.dataset.attention));
    assert.deepEqual(keys, ['login:d', `folder:${ids['old-site']}`, 'limit:a:week:all models', 'limit:b:week:all models']);
    assert.equal(await ui.page.locator('.ad-side nav em').textContent(), '4');
    await ui.page.locator(`[data-attention="folder:${ids['old-site']}"] a`).click();
    await ui.page.locator('project-form-dialog dialog[open] #pf-name').waitFor();
    assert.equal(await ui.page.locator('#pf-name').inputValue(), 'old-site');
    assert.equal(new URL(ui.page.url()).search, '', 'F5 does not open the form again');
    await ui.page.keyboard.press('Escape');
    await ui.page.goto(`${base}/manage/`);
    await ui.page.locator('[data-attention="login:d"] a').click();
    await ui.page.locator('.sets[data-account="d"] [data-act="login-web"]').waitFor();
  }));

test('accounts: open Claude asks for the folder, start a session, log out, the history of the chosen account', () =>
  on('/manage/accounts/', 'accounts', async (ui) => {
    await ui.page.locator('[data-act="run"]').click();
    await ui.page.locator('#launch-dialog[open] .fs-row', { hasText: 'sample-app' }).click();
    await ui.page.locator('#la-open:enabled').click();
    await toast(ui, 'Đã mở Claude tại sample-app');
    assert.equal(opened.at(-1).cwd, path.join(sandbox.home, 'work', 'sample-app'));

    assert.ok((await ui.page.locator('.pt').count()) >= 7, 'one dot per reading of the week');
    await ui.page.locator('[data-range="day"]').click();
    await ui.page.locator('[data-range="day"][aria-pressed="true"]').waitFor();
    const box = await ui.page.locator('.plot').boundingBox();
    await ui.page.mouse.move(box.x + box.width * 0.24, box.y + 20);
    assert.match(await ui.page.locator('.probe b').textContent(), /· 70%$/, 'the pointer reads a real reading');

    await ui.page.locator('[data-pick="b"]').click();
    await ui.page.locator('.sets[data-account="b"]').waitFor();
    assert.equal(new URL(ui.page.url()).search, '?id=b');
    await ui.page.locator('.btn-activate').click();
    await toast(ui, `Đã bắt đầu phiên usage của ${ACCOUNTS.ready.email}`);
    ui.page.once('dialog', (d) => d.accept());
    await ui.page.locator('[data-act="logout"]').click();
    await toast(ui, 'Đã đăng xuất');
    await ui.page.locator('.sets[data-account="b"] .stt', { hasText: 'Mất kết nối' }).waitFor();
  }));

test('projects: search on the server, filters, sort, fold, more rows, and a row opens its conversation', () =>
  on('/manage/projects/', 'projects', async (ui) => {
    const { page } = ui;
    const group = (name) => page.locator(`tbody[data-project="${ids[name]}"]`);
    const rows = (name) => group(name).locator('tr[data-session]');
    assert.equal(await rows('sample-app').count(), 5, 'a long group starts cut');
    await group('sample-app').locator('[data-cmd="more"]').click();
    assert.equal(await rows('sample-app').count(), 12);

    await page.locator('[data-sort="title"]').click();
    assert.equal(await page.locator('th.k-title').getAttribute('aria-sort'), 'ascending');
    assert.match(await rows('sample-app').first().textContent(), /Bảng conversation/);

    await group('landing-site').locator('.gr-fold').click();
    assert.equal(await rows('landing-site').count(), 0);

    await page.locator('[data-filter="starred"]').click();
    assert.deepEqual(await page.locator('tr[data-session]').evaluateAll((els) => els.map((e) => e.dataset.session)), [S(3)]);
    await page.locator('[data-filter="all"]').click();

    await page.keyboard.press('/');
    await page.keyboard.type('trang chu'); // no diacritics needed: the server's search
    await page.waitForFunction((n) => document.querySelectorAll('tr.gr').length === n, 1);
    await page.locator('[data-filter-input]').fill('không có gì khớp');
    await page.locator('.empty', { hasText: 'Không có conversation nào khớp' }).locator('button').click();
    await rows('sample-app').first().waitFor();

    await rows('sample-app').filter({ hasText: 'Sửa lỗi đăng nhập' }).locator('.k-time').click(); // anywhere on the row
    await page.waitForURL(/projects\/detail/);
    await page.locator('#conversation-pane .vtitle .t', { hasText: 'Sửa lỗi đăng nhập' }).waitFor();
    assert.equal(await page.locator('.ad-side nav [aria-current]').textContent(), 'Projects');
  }));

test('projects: "Mới", "Tiếp tục" and VS Code do what they say', () =>
  on('/manage/projects/', 'projects-launch', async (ui) => {
    const sample = ui.page.locator(`tbody[data-project="${ids['sample-app']}"]`);
    const before = opened.length;
    const withMachineAccount = () => ui.page.locator('#launch-dialog[open] #la-open').click(); // several accounts: asked first (plans/16)
    await sample.locator('[data-cmd="new"]').click();
    await withMachineAccount();
    await toast(ui, 'Session mới · sample-app');
    await sample.locator(`[data-session="${S(1)}"] [data-cmd="resume"]`).click();
    await withMachineAccount();
    await toast(ui, 'Tiếp tục conversation · sample-app');
    assert.equal(opened.length, before + 2);
    assert.ok(JSON.stringify(opened.at(-1)).includes(S(1)), 'the conversation of that row');
    await sample.locator('[data-cmd="vscode"]').click();
    await toast(ui, 'Đang mở sample-app trong VS Code');
    assert.equal(openedFiles.at(-1).app, 'vscode');
    assert.equal(new URL(ui.page.url()).pathname, '/manage/projects/', 'a button on a row does not open the row');
  }));

test('keyboard: 1-4 the pages, ↑ ↓ the rows, Enter opens; never while typing', () =>
  on('/manage/', 'keyboard', async ({ page }) => {
    await page.keyboard.press('3');
    await page.waitForURL('**/manage/projects/');
    await page.locator('tr[data-session]').first().waitFor();
    await page.locator('[data-filter-input]').focus();
    await page.keyboard.type('4');
    assert.equal(new URL(page.url()).pathname, '/manage/projects/');
    await page.keyboard.press('Backspace');
    await page.keyboard.press('Escape');
    await page.locator(`[data-session="${S(1)}"]`).waitFor();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    const focused = await page.evaluate(() => document.activeElement?.closest('tr')?.dataset.session);
    assert.ok(focused, 'a row has the focus');
    await page.keyboard.press('Enter');
    await page.waitForURL(new RegExp(`session=${focused}`));
  }));

test('changing page shows the last lists at once; locking forgets them', () =>
  on('/manage/', 'tab-memory', async ({ page }) => {
    await page.route('**/api/projects', () => {}); // the next page's own answer never comes
    await page.locator('.ad-side nav [data-page="projects"]').click();
    await page.locator('tr[data-session]').first().waitFor();
    await page.unroute('**/api/projects');
    await page.locator('#lock').click();
    await page.waitForURL(`${base}/`);
    assert.equal(await page.evaluate(() => sessionStorage.getItem('admin.lastPage.v1')), null);
  }));

test('light / dark: at once, saved, kept after F5; another open tab follows without reloading, and reloads for a language', () =>
  on('/manage/usage/', 'look-keys', async ({ page }) => {
    const theme = (p) => p.evaluate(() => document.documentElement.dataset.theme);
    const other = await page.context().newPage();
    await other.goto(`${base}/manage/projects/`);
    await other.waitForLoadState('networkidle');
    await other.evaluate(() => (window.sameDocument = true));
    await page.locator('#theme-key').click();
    assert.equal(await theme(page), 'dark');
    await other.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    assert.equal(await other.evaluate(() => window.sameDocument), true, 'the other tab was not reloaded for a colour mode');
    await page.reload();
    assert.equal(await theme(page), 'dark');
    assert.equal((await app.get('/api/settings')).body.mode, 'dark');
    await Promise.all([other.waitForEvent('load'), page.waitForEvent('load'), page.locator('[data-lang-key="en"]').click()]);
    assert.equal(await other.evaluate(() => document.documentElement.lang), 'en');
    assert.equal(await page.locator('.ad-find').textContent(), 'Open a projectCtrl K');
  }));

test('menu: only the page changes, in place; the menu and the bar are never drawn again; every address, Back and Forward work', () =>
  on('/manage/', 'in-place', async ({ page }) => {
    await page.locator('tr[data-session]').first().waitFor();
    // Marks that a new document would lose, and every change in the menu outside its items
    await page.evaluate(() => {
      window.sameDocument = true;
      window.changes = [];
      const watch = (sel) =>
        new MutationObserver((list) => list.forEach((m) => window.changes.push(`${sel}: ${m.type} ${m.attributeName ?? ''}`))).observe(document.querySelector(sel), {
          subtree: true, childList: true, attributes: true, characterData: true,
        });
      watch('.ad-brand');
      watch('.now');
    });
    const at = async (name, address) => {
      await page.locator(`admin-${name} > *`).first().waitFor();
      assert.equal(await page.locator('.ad-side nav [aria-current]').getAttribute('data-page'), name);
      assert.equal(await page.locator('.ad-main > :not(compatibility-banner)').count(), 1, 'one page at a time');
      assert.equal(new URL(page.url()).pathname, address);
      assert.equal(await page.evaluate(() => window.sameDocument), true, `${name}: same document`);
      assert.equal(await page.title(), await page.locator('.ad-bar h1').textContent());
    };
    for (const [name, address] of [['accounts', '/manage/accounts/'], ['projects', '/manage/projects/'], ['usage', '/manage/usage/'], ['overview', '/manage/']]) {
      await page.locator(`.ad-side nav [data-page="${name}"]`).click();
      await at(name, address);
    }
    assert.deepEqual(await page.evaluate(() => window.changes), []);
    await page.goBack();
    await at('usage', '/manage/usage/');
    await page.goForward();
    await at('overview', '/manage/');
    await page.locator('tr[data-account="b"] .ad-row-link').click();
    await page.locator('.sets[data-account="b"]').waitFor();
    await at('accounts', '/manage/accounts/');
    await page.reload();
    await page.locator('.sets[data-account="b"]').waitFor();
    const [tab] = await Promise.all([page.context().waitForEvent('page'), page.locator('.ad-side nav [data-page="usage"]').click({ modifiers: ['Control'] })]);
    await tab.locator('admin-usage .tot').waitFor();
    await tab.close();
  }));
