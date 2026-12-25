// "Hải đăng" (plan 11 row 8), the states that show something else than an ordinary day (admin-layout.ui.js): popups, first figures on
// their way, `/usage` or the server failing, first visit, nobody logged in, nothing to act on. Layout rules + no console error;
// screenshots in test-output/ui-admin/.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { ACCOUNTS, USAGE, seedDay } from './support/admin-seed.js';
import { Sandbox } from '../support/sandbox.js';

process.env.CAD_UI_THEME = 'admin'; // the sandbox saves it as the owner's choice at every reset; own screenshot folder
process.env.FAKE_CLAUDE_USAGE = USAGE;
const { WIDTHS, launchBrowser, openPage } = await import('./support/ui-browser.js');
const sandbox = new Sandbox().activate();
const { startTestServer, fakeSessionManager, claudeProcess } = await import('../support/test-server.js');
let app;
let browser;
let base;
let ids;

before(async () => {
  app = await startTestServer({ sessionManager: fakeSessionManager([claudeProcess(4100), claudeProcess(4200)]) });
  base = `http://localhost:${app.port}`;
  browser = await launchBrowser();
  ids = await seedDay(app, sandbox);
});
after(async () => {
  await browser?.close();
  await app.close();
  sandbox.dispose();
});

const PAGES = { overview: '/manage/', accounts: '/manage/accounts/', projects: '/manage/projects/', usage: '/manage/usage/' };

async function open(ui, url) {
  await ui.page.goto(`${base}${url}`);
  await ui.page.waitForLoadState('networkidle');
}

/** Every width at once (own browser contexts); every failure is reported, not only the first. */
async function atEveryWidth(label, scenario, options = {}) {
  const results = await Promise.allSettled(
    WIDTHS.map(async (size) => {
      const ui = await openPage(browser, { ...size, ...options });
      try {
        await scenario(ui, size);
        await ui.check(`${label}-${size.name}`);
      } finally {
        await ui.close();
      }
    }),
  );
  const failures = results.filter((r) => r.status === 'rejected').map((r) => r.reason.message);
  if (failures.length) throw new Error(failures.join('\n'));
}

test('popups: switch (two accounts, what closes), connect, delete, project form, Ctrl K, settings, appearance', async () => {
  const popups = {
    switch: ['/manage/accounts/?id=b', async (p) => (await p.locator('.sets .btn-switch').click(), p.locator('#sw-sessions li').first().waitFor())],
    connect: ['/manage/accounts/', async (p) => p.locator('#connect').click()],
    delete: ['/manage/accounts/?id=b', async (p) => p.locator('[data-act="delete"]').click()],
    'project-form': ['/manage/projects/', async (p) => p.locator(`tbody[data-project="${ids['sample-app']}"] [data-cmd="edit"]`).click()],
    'project-add': ['/manage/projects/', async (p) => p.locator('#add-project').click()],
    command: ['/manage/', async (p) => (await p.locator('#quick-open').click(), p.locator('.ql-item').first().waitFor())],
    settings: ['/manage/usage/', async (p) => p.locator('#settings').click()],
    appearance: ['/manage/', async (p) => (await p.locator('#appearance-open').click(), p.locator('.ap-ui:not([disabled])').first().waitFor())],
  };
  const results = await Promise.allSettled(
    Object.entries(popups).map(async ([name, [url, act]]) => {
      for (const [size, colorScheme] of [[WIDTHS[1], 'light'], [WIDTHS[3], 'dark']]) {
        const ui = await openPage(browser, { ...size, colorScheme });
        try {
          await open(ui, url);
          await act(ui.page);
          await ui.check(`popup-${name}-${size.name}`);
        } finally {
          await ui.close();
        }
      }
    }),
  );
  const failures = results.filter((r) => r.status === 'rejected').map((r) => r.reason.message);
  if (failures.length) throw new Error(failures.join('\n'));
});

test('first figures on their way: empty shapes, no number', async () => {
  await atEveryWidth('loading', async (ui) => {
    await ui.page.route('**/api/accounts/*/limits*', () => {}); // never answers
    await ui.page.route('**/api/accounts/*/usage', () => {});
    await ui.page.goto(`${base}/manage/`);
    await ui.page.locator('.cur .lm.is-ghost').first().waitFor();
    assert.equal(await ui.page.locator('.cur .pc').first().textContent(), '—');
  });
});

test('`/usage` fails: Claude\'s own message, the rest of the page works', async () => {
  await atEveryWidth('limits-error', async (ui) => {
    await ui.page.route('**/api/accounts/*/limits*', (r) => r.fulfill({ json: { fetchedAt: new Date().toISOString(), error: 'Invalid API key', code: 'INTERNAL', limits: [] } }));
    await open(ui, '/manage/');
    await ui.page.locator('.cur .ad-problem', { hasText: 'Invalid API key' }).waitFor();
    await ui.page.locator('.ses .ad-row-link').first().waitFor();
  });
});

test('the server cannot list projects / accounts: said on the page, with a way to try again', async () => {
  const options = { allowHttpErrors: ['/api/'] };
  const ui = await openPage(browser, options);
  try {
    await ui.page.route('**/api/projects', (r) => r.fulfill({ status: 500, json: { error: 'Lỗi thử' } }));
    await ui.page.route('**/api/accounts', (r) => r.fulfill({ status: 500, json: { error: 'Lỗi thử' } }));
    await open(ui, '/manage/projects/');
    await ui.page.locator('.ad-first', { hasText: 'Lỗi thử' }).locator('button', { hasText: 'Thử lại' }).waitFor();
    await open(ui, '/manage/');
    await ui.page.locator('[role="alert"]', { hasText: 'Lỗi thử' }).waitFor();
    await ui.check('server-errors');
  } finally {
    await ui.close();
  }
});

test('first visit: no account, no project; nobody logged in; nothing needs attention', async () => {
  sandbox.seed([]);
  for (const page of ['overview', 'accounts', 'projects', 'usage']) await atEveryWidth(`empty-${page}`, (ui) => open(ui, PAGES[page]));
  sandbox.seed([ACCOUNTS.ready]);
  await atEveryWidth('no-active-account', async (ui) => {
    await open(ui, '/manage/');
    await ui.page.locator('.cur', { hasText: '~/.claude chưa đăng nhập' }).waitFor();
  });
  sandbox.seed([ACCOUNTS.active]);
  process.env.FAKE_CLAUDE_USAGE = 'Current session: 6% used · resets 1:29pm (UTC)';
  try {
    const ui = await openPage(browser);
    try {
      await open(ui, '/manage/');
      await ui.page.locator('#refresh').click(); // past the server's short cache of the figures above
      await ui.page.locator('[data-panel="attention"]', { hasText: 'Không có gì' }).waitFor();
      await ui.check('all-is-well');
    } finally {
      await ui.close();
    }
  } finally {
    process.env.FAKE_CLAUDE_USAGE = USAGE;
  }
});
