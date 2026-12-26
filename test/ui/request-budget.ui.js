// What each page asks the server for, when it opens and when it refreshes itself (back to the tab, every minute), and how many
// times the running processes are listed for it (a PowerShell of 1–3 s each on Windows). Plan 18 §4: a page that starts to ask
// twice, or a new one that polls too much, turns this red.
import { test, before, after } from 'node:test';
import { Sandbox } from '../support/sandbox.js';
import { matchSnapshot } from '../support/snapshot.js';
import { launchBrowser, openPage } from './support/ui-browser.js';
import { USAGE, seedDay } from './support/seed.js';

const sandbox = new Sandbox().activate();
process.env.FAKE_CLAUDE_USAGE = USAGE;
const { startTestServer, fakeSessionManager } = await import('../support/test-server.js');
const sessionManager = fakeSessionManager();
let scans = 0;
const list = sessionManager.list;
sessionManager.list = async () => (scans++, list());
let app, browser, ids;

before(async () => {
  app = await startTestServer({ sessionManager });
  ids = await seedDay(app, sandbox);
  browser = await launchBrowser();
});
after(async () => { await browser?.close(); await app?.close(); sandbox.dispose(); });

const QUIET_MS = 1200;
/** Resolves once the page asked for nothing for a while. */
async function settled(page, asked) {
  for (let last = -1; last !== asked.length;) {
    last = asked.length;
    await page.waitForTimeout(QUIET_MS);
  }
}
const tally = (asked) => Object.fromEntries(Object.entries(asked.reduce((t, u) => ({ ...t, [u]: (t[u] ?? 0) + 1 }), {})).sort(([a], [b]) => a.localeCompare(b)));

test('each page: what it asks for when it opens, and at a refresh', { timeout: 120_000 }, async () => {
  const pages = {
    overview: '/manage/',
    accounts: '/manage/accounts/',
    projects: '/manage/projects/',
    usage: '/manage/usage/',
    'project page': `/manage/projects/detail/?id=${ids['sample-app']}`,
    home: '/',
  };
  const seen = {};
  for (const [name, url] of Object.entries(pages)) {
    const ui = await openPage(browser);
    const asked = [];
    ui.page.on('request', (r) => {
      const { pathname } = new URL(r.url());
      if (pathname.startsWith('/api/')) asked.push(`${r.method()} ${pathname.replace(/p-[0-9a-f]{8}/, ':id').replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/, ':sid')}`);
    });
    await ui.page.waitForTimeout(5100); // what the server keeps for 5 s is asked for again
    scans = 0;
    await ui.page.goto(`http://localhost:${app.port}${url}`);
    await settled(ui.page, asked);
    const opened = { requests: tally(asked), processLists: scans };
    await ui.page.waitForTimeout(5100);
    asked.length = 0;
    scans = 0;
    await ui.page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await settled(ui.page, asked);
    seen[name] = { opened, refreshed: { requests: tally(asked), processLists: scans } };
    await ui.close();
  }
  matchSnapshot('request-budget', seen);
});
