// Which account a project opens with (plans/16 §4, row 12), in a real browser on the real API (sandbox): the popup at every
// width, light and dark; Enter opens with the machine's account as before; another account opens side by side; Cancel and Esc
// open nothing; one usable account asks nothing. Screenshots in test-output/ui/.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { ACCOUNTS, S, seedDay, seedHistory } from './support/seed.js';
import { Sandbox } from '../support/sandbox.js';

const { WIDTHS, launchBrowser, openPage } = await import('./support/ui-browser.js');
const sandbox = new Sandbox().activate();
const { startTestServer, fakeSessionManager, claudeProcess, waitFor } = await import('../support/test-server.js');
const B = { id: 'b', email: ACCOUNTS.ready.email };
let app;
let browser;
let base;
let ids;

async function seed(accounts) {
  ids = await seedDay(app, sandbox, accounts);
  for (const id of ['b', 'c']) sandbox.writeFile(`${sandbox.vault(id).dir}/.merged-into-live.json`, {});
}
before(async () => {
  const sessions = fakeSessionManager(
    [claudeProcess(4100), claudeProcess(4200)],
    [{ pid: 4100, sessionId: 's-1' }, { pid: 4200, sessionId: 's-2', account: B }],
  );
  app = await startTestServer({ sessionManager: sessions });
  base = `http://localhost:${app.port}`;
  browser = await launchBrowser();
  await seed();
  seedHistory(sandbox, 'c');
});
after(async () => {
  await browser?.close();
  await app.close();
  sandbox.dispose();
});

const popup = (ui) => ui.page.locator('#launch-dialog[open]');
const lastOpened = () => app.opened.at(-1);

async function projects(options = {}) {
  const ui = await openPage(browser, { width: 1366, height: 900, ...options });
  await ui.page.goto(`${base}/manage/projects/`);
  await ui.page.waitForLoadState('networkidle');
  return ui;
}
const project = (ui, name = 'sample-app') => ui.page.locator(`tbody[data-project="${ids[name]}"]`);

async function ask(ui) {
  await project(ui).locator('[data-cmd="new"]').click();
  await popup(ui).waitFor();
}

for (const colorScheme of ['light', 'dark']) {
  test(`the popup at every width, ${colorScheme}: figures, a long address, what runs`, async () => {
    const results = await Promise.allSettled(
      WIDTHS.map(async (size) => {
        const ui = await openPage(browser, { ...size, colorScheme });
        try {
          await ui.page.goto(`${base}/manage/projects/detail/?id=${ids['sample-app']}&session=${S(1)}`);
          await ui.page.locator('.vhead [data-cmd="resume"]').click();
          await popup(ui).locator('small', { hasText: 'đang chạy' }).first().waitFor();
          await popup(ui).locator('[data-account="b"]').click(); // not the machine's: the cache warning shows
          await popup(ui).locator('#la-warning').waitFor();
          await ui.check(`launch-account-${colorScheme}-${size.name}`);
        } finally {
          await ui.close();
        }
      }),
    );
    const failures = results.filter((r) => r.status === 'rejected').map((r) => r.reason.message);
    assert.deepEqual(failures, []);
  });
}

test('Enter opens with the machine account; ↓ Enter with the next one, side by side; the toast says which', async () => {
  const ui = await projects();
  try {
    await ask(ui);
    assert.equal(await popup(ui).locator('input:checked').count(), 1);
    assert.equal(await popup(ui).locator('.la-row:has(input:checked)').getAttribute('data-account'), 'a');
    assert.deepEqual(await popup(ui).locator('.la-row').evaluateAll((rows) => rows.map((r) => r.dataset.account)), ['a', 'b', 'c'], 'connected accounts only');
    let before = app.opened.length;
    await ui.page.keyboard.press('Enter');
    await waitFor(() => app.opened.length === before + 1, 'opened with the machine account');
    assert.equal(lastOpened().target.envConfigDir, null);

    await popup(ui).waitFor({ state: 'detached' });
    await ask(ui);
    before = app.opened.length;
    await ui.page.keyboard.press('ArrowDown');
    await ui.page.keyboard.press('Enter');
    await ui.page.locator('#toast.show', { hasText: B.email }).waitFor();
    assert.equal(app.opened.length, before + 1);
    assert.equal(lastOpened().target.envConfigDir, sandbox.vault('b').dir);
    await ui.check('launch-account-opened');
  } finally {
    await ui.close();
  }
});

test('Cancel and Esc open nothing and the button works again; Ctrl K asks too', async () => {
  const ui = await projects();
  try {
    const before = app.opened.length;
    await ask(ui);
    await ui.page.locator('#la-cancel').click();
    await popup(ui).waitFor({ state: 'detached' });
    await ask(ui);
    await ui.page.keyboard.press('Escape');
    await popup(ui).waitFor({ state: 'detached' });
    await ui.page.keyboard.press('Control+k');
    await ui.page.locator('#ql-input').fill('sample');
    await ui.page.locator('.ql-item').first().waitFor();
    await ui.page.keyboard.press('Shift+Enter');
    await popup(ui).waitFor();
    assert.equal(app.opened.length, before, 'nothing opened so far');
    await popup(ui).locator('[data-account="b"]').click();
    await ui.page.locator('#la-open').click();
    await waitFor(() => app.opened.length === before + 1, 'opened from Ctrl K');
    assert.equal(lastOpened().target.id, 'b');
    await ui.check('launch-account-quick');
  } finally {
    await ui.close();
  }
});

test('B1: "+ New" on two projects before the popup is there: one popup, and both keys work again', async () => {
  const ui = await projects();
  try {
    let answer;
    const slow = new Promise((resolve) => (answer = resolve));
    await ui.page.route('**/api/accounts', async (r) => (await slow, r.continue()));
    const keys = ['sample-app', 'landing-site'].map((name) => project(ui, name).locator('[data-cmd="new"]').first());
    for (const key of keys) await key.click();
    answer();
    await popup(ui).waitFor();
    await ui.page.locator('#la-cancel').click();
    await popup(ui).waitFor({ state: 'detached' });
    for (const key of keys) {
      await key.click({ timeout: 3000 });
      await popup(ui).waitFor({ timeout: 3000 });
      await ui.page.locator('#la-cancel').click();
      await popup(ui).waitFor({ state: 'detached' });
    }
    // The accounts cannot be read: said, and the key works again
    await ui.page.unroute('**/api/accounts');
    await ui.page.route('**/api/accounts', (r) => r.abort('connectionrefused'));
    await keys[0].click();
    await ui.page.locator('#toast.show', { hasText: 'Không kết nối được server' }).waitFor();
    await ui.page.unroute('**/api/accounts');
    await keys[0].click({ timeout: 3000 });
    await popup(ui).waitFor({ timeout: 3000 });
    ui.errors.length = 0; // the refused request is the scenario
  } finally {
    await ui.close();
  }
});

test('only one usable account: opens at once, nothing asked', async () => {
  await seed([ACCOUNTS.active, ACCOUNTS.disconnected]);
  const ui = await projects();
  try {
    const before = app.opened.length;
    await project(ui).locator('[data-cmd="new"]').click();
    await waitFor(() => app.opened.length === before + 1, 'opened');
    assert.equal(await popup(ui).count(), 0);
  } finally {
    await ui.close();
    await seed();
  }
});
