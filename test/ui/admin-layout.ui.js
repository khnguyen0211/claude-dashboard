// "Hải đăng" (plans 11 row 8, 12 row 9) in a real browser on the real server (sandbox home + fake `claude`): its five pages (home page: admin-home.ui.js)
// at every width, light and dark, the same frame on each, the folded menu (other states: admin-states.ui.js). Layout rules + no console error + no failed request; screenshots in test-output/ui-admin/ for a human look.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { S, USAGE, seedDay } from './support/admin-seed.js';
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

const detail = (tab = 'conversations') => `/manage/projects/detail/?id=${ids['sample-app']}&tab=${tab}&session=${S(1)}`;
const PAGES = {
  overview: () => '/manage/',
  accounts: () => '/manage/accounts/',
  'account-ready': () => '/manage/accounts/?id=b',
  'account-lost': () => '/manage/accounts/?id=d',
  projects: () => '/manage/projects/',
  usage: () => '/manage/usage/',
  conversation: () => detail(),
  source: () => detail('source'),
  harness: () => detail('harness'),
};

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

for (const colorScheme of ['light', 'dark']) {
  for (const [name, url] of Object.entries(PAGES)) {
    test(`${name}, ${colorScheme}: every width`, () => atEveryWidth(`${name}-${colorScheme}`, (ui) => open(ui, url()), { colorScheme }));
  }
}

test('the frame is the same on every page: menu, bar and its keys never move', async () => {
  const ui = await openPage(browser);
  try {
    const seen = [];
    for (const page of ['overview', 'accounts', 'usage', 'projects', 'conversation']) {
      await open(ui, PAGES[page]());
      seen.push(
        await ui.page.evaluate(() =>
          ['.ad-side', '.ad-bar', '.ad-side nav', 'look-keys .lk-lang', '#theme-key', '#settings', '#appearance-open', '#lock', '.ad-main'].map((s) => {
            const r = document.querySelector(s).getBoundingClientRect();
            return `${s} ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`;
          }),
        ),
      );
    }
    for (const frame of seen) assert.deepEqual(frame, seen[0]);
  } finally {
    await ui.close();
  }
});

test('menu folded: icons only, kept on the next page', async () => {
  const ui = await openPage(browser, { colorScheme: 'light' });
  try {
    await open(ui, '/manage/');
    await ui.page.locator('#fold-menu').click();
    await ui.check('menu-folded-overview');
    await open(ui, '/manage/projects/');
    assert.equal(await ui.page.locator('.ad-side').evaluate((el) => el.offsetWidth), 62);
    await ui.page.locator('#fold-menu').click();
    assert.equal(await ui.page.locator('#fold-menu').getAttribute('aria-expanded'), 'true');
  } finally {
    await ui.close();
  }
});
