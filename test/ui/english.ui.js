// Plan 12 row 10: The app in English (the default language), every page and popup: the layout holds at every width and no Vietnamese is
// left, except the names of the sample conversations. Screenshots in test-output/ui/en-*.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { S, USAGE, seedDay } from './support/seed.js';
import { vietnameseLeft } from './support/vietnamese-left.js';
import { Sandbox } from '../support/sandbox.js';

process.env.CAD_LANGUAGE = 'default'; // the owner chose nothing: the app's own default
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

const detail = (tab) => `/manage/projects/detail/?id=${ids['sample-app']}&tab=${tab}&session=${S(1)}`;
const PAGES = {
  home: () => '/',
  overview: () => '/manage/',
  accounts: () => '/manage/accounts/',
  'account-lost': () => '/manage/accounts/?id=d',
  projects: () => '/manage/projects/',
  usage: () => '/manage/usage/',
  conversation: () => detail('conversations'),
  source: () => detail('source'),
  harness: () => detail('harness'),
};

async function open(ui, url) {
  await ui.page.goto(`${base}${url}`);
  await ui.page.waitForLoadState('networkidle');
}

test('the "Open a project" key: Ctrl K keeps clear of its edge at every width', async () => {
  for (const size of WIDTHS.filter((w) => w.width > 1100))
    for (const url of ['/', '/manage/']) {
      const ui = await openPage(browser, size);
      await ui.page.goto(`${base}${url}`);
      const kbd = ui.page.locator('#quick-open kbd');
      await kbd.waitFor();
      const air = await kbd.evaluate((k) => k.closest('button').getBoundingClientRect().right - k.getBoundingClientRect().right);
      assert.ok(air >= 7, `${url} ${size.name}: ${air.toFixed(1)} px`);
      await ui.close();
    }
});

for (const [name, url] of Object.entries(PAGES)) {
  test(`${name} in English, every width`, async () => {
    const results = await Promise.allSettled(
      WIDTHS.map(async (size) => {
        const ui = await openPage(browser, { ...size, colorScheme: size.width > 1000 ? 'light' : 'dark' });
        try {
          await open(ui, url());
          assert.equal(await ui.page.evaluate(() => document.documentElement.lang), 'en');
          assert.deepEqual(await vietnameseLeft(ui.page), [], `${name} ${size.name}`);
          await ui.check(`en-${name}-${size.name}`);
        } finally {
          await ui.close();
        }
      }),
    );
    const failures = results.filter((r) => r.status === 'rejected').map((r) => r.reason.message);
    if (failures.length) throw new Error(failures.join('\n'));
  });
}

test('popups in English: switch, connect, delete, project form, Ctrl K, settings, account of a launch', async () => {
  const popups = {
    switch: ['/manage/accounts/?id=b', async (p) => (await p.locator('.sets .btn-switch').click(), p.locator('#sw-sessions li').first().waitFor())],
    connect: ['/manage/accounts/', async (p) => p.locator('#connect').click()],
    delete: ['/manage/accounts/?id=b', async (p) => p.locator('[data-act="delete"]').click()],
    'project-add': ['/manage/projects/', async (p) => p.locator('#add-project').click()],
    command: ['/manage/', async (p) => (await p.locator('#quick-open').click(), p.locator('.ql-item').first().waitFor())],
    settings: ['/manage/usage/', async (p) => p.locator('#settings').click()],
    launch: [
      '/manage/projects/',
      async (p) => {
        await p.locator('[data-session] [data-cmd="resume"], [data-cmd="new"]').first().click();
        await p.locator('#launch-dialog[open] .la-row').nth(1).click();
      },
    ],
  };
  const results = await Promise.allSettled(
    Object.entries(popups).map(async ([name, [url, act]]) => {
      const ui = await openPage(browser, { ...WIDTHS[1], colorScheme: 'light' });
      try {
        await open(ui, url);
        await act(ui.page);
        assert.deepEqual(await vietnameseLeft(ui.page), [], name);
        await ui.check(`en-popup-${name}`);
      } finally {
        await ui.close();
      }
    }),
  );
  const failures = results.filter((r) => r.status === 'rejected').map((r) => r.reason.message);
  if (failures.length) throw new Error(failures.join('\n'));
});

test('EN | VI in the bar: the page comes back in the other language, for every page after it', async () => {
  const ui = await openPage(browser, { colorScheme: 'light' });
  try {
    await open(ui, '/manage/usage/');
    await Promise.all([ui.page.waitForEvent('load'), ui.page.locator('[data-lang-key="vi"]').click()]);
    await open(ui, '/manage/');
    await ui.page.locator('.ad-bar h1', { hasText: 'Tổng quan' }).waitFor();
    await Promise.all([ui.page.waitForEvent('load'), ui.page.locator('[data-lang-key="en"]').click()]);
    await ui.page.locator('.ad-bar h1', { hasText: 'Overview' }).waitFor();
    await ui.page.locator('#theme-key').click();
    assert.equal(await ui.page.evaluate(() => document.documentElement.dataset.theme), 'dark');
    await ui.page.waitForTimeout(300);
    assert.equal((await app.get('/api/settings')).body.mode, 'dark');
  } finally {
    await ui.close();
  }
});
