// The session is over while a page is open (expired, or locked in another tab), on every managed page: back to the locked home
// page, and nothing the tab kept about accounts and conversations is left in it (plan 18, B3).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { USAGE, seedDay } from './support/seed.js';
import { Sandbox } from '../support/sandbox.js';

process.env.FAKE_CLAUDE_USAGE = USAGE;
const { launchBrowser, openPage } = await import('./support/ui-browser.js');
const sandbox = new Sandbox().activate();
const { startTestServer, fakeSessionManager } = await import('../support/test-server.js');
let app;
let browser;
let ids;

before(async () => {
  app = await startTestServer({ sessionManager: fakeSessionManager() });
  browser = await launchBrowser();
  ids = await seedDay(app, sandbox);
});
after(async () => {
  await browser?.close();
  await app.close();
  sandbox.dispose();
});

const kept = (page) => page.evaluate(() => sessionStorage.getItem('admin.lastPage.v1'));
const PAGES = ['/manage/', '/manage/accounts/', '/manage/projects/', '/manage/usage/', 'project'];

for (const name of PAGES)
  test(`${name}: the session ends while it is open`, async () => {
    app.auth.authenticated = true;
    const base = `http://localhost:${app.port}`;
    const ui = await openPage(browser, { width: 1366, height: 900 });
    try {
      const { page } = ui;
      await page.goto(`${base}/manage/projects/`); // leaves its lists in the tab
      await page.waitForLoadState('networkidle');
      await page.goto(base + (name === 'project' ? `/manage/projects/detail/?id=${ids['sample-app']}` : name));
      await page.waitForLoadState('networkidle');
      assert.match(await kept(page), /@example\.com/, 'the tab keeps what it showed while the session lasts');
      app.auth.authenticated = false;
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await page.waitForURL((url) => url.pathname === '/');
      await page.locator('#unlock').waitFor();
      assert.equal(await kept(page), null);
      ui.errors.length = 0; // the 401 is the scenario
    } finally {
      app.auth.authenticated = true;
      await ui.close();
    }
  });
