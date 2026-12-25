// Plan 12 row 11: the two older UIs in English — every page at every width: the layout holds, no Vietnamese is left. "Bầu trời" under
// `npm run test:ui`, "Bàn điều khiển" under `npm run test:ui:console`; "Hải đăng": admin-english.ui.js.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { S, USAGE, seedDay } from './support/admin-seed.js';
import { vietnameseLeft } from './support/vietnamese-left.js';
import { Sandbox } from '../support/sandbox.js';
import { WIDTHS, launchBrowser, openPage } from './support/ui-browser.js';

process.env.CAD_LANGUAGE = 'en';
process.env.FAKE_CLAUDE_USAGE = USAGE;
const sandbox = new Sandbox().activate();
const { startTestServer, fakeSessionManager, claudeProcess } = await import('../support/test-server.js');
let app;
let browser;
let ids;

before(async () => {
  app = await startTestServer({ sessionManager: fakeSessionManager([claudeProcess(4100)]) });
  browser = await launchBrowser();
  ids = await seedDay(app, sandbox);
});
after(async () => {
  await browser?.close();
  await app.close();
  sandbox.dispose();
});

const PAGES = {
  home: () => '/',
  accounts: () => '/manage/',
  projects: () => '/manage/projects/',
  conversation: () => `/manage/projects/detail/?id=${ids['sample-app']}&session=${S(1)}`,
  harness: () => `/manage/projects/detail/?id=${ids['sample-app']}&tab=harness`,
};

for (const [name, url] of Object.entries(PAGES)) {
  test(`${name} in English, every width`, async () => {
    const results = await Promise.allSettled(
      WIDTHS.map(async (size) => {
        const ui = await openPage(browser, size);
        try {
          await ui.page.goto(`http://localhost:${app.port}${url()}`);
          await ui.page.waitForLoadState('networkidle');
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
