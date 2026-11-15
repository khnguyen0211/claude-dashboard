// The home page (locked and unlocked) in a real browser at every width: same layout rules and error
// checks as the dashboard.
import { test, before, after } from 'node:test';
import { Sandbox } from '../support/sandbox.js';
import { WIDTHS, launchBrowser, openPage } from './support/ui-browser.js';

const sandbox = new Sandbox().activate();
const { startTestServer } = await import('../support/test-server.js');
let app;
let browser;
let base;

before(async () => {
  app = await startTestServer();
  base = `http://localhost:${app.port}`;
  browser = await launchBrowser();
  sandbox.seed([
    { id: 'a', uuid: 'uuid-a', email: 'an.nguyen.demo@example.com', active: true },
    { id: 'b', uuid: 'uuid-b', email: 'binh.tran.demo@example.com' },
  ]);
});
after(async () => {
  await browser?.close();
  await app.close();
  sandbox.dispose();
});

async function atEveryWidth(label, scenario) {
  const failures = [];
  for (const size of WIDTHS) {
    const ui = await openPage(browser, size);
    try {
      await scenario(ui);
      await ui.check(`${label}-${size.name}`);
    } catch (err) {
      failures.push(err.message);
    } finally {
      await ui.close();
    }
  }
  if (failures.length) throw new Error(failures.join('\n'));
}

test('home: clock and app tiles; the passkey gate when locked', async () => {
  app.auth.authenticated = true;
  await atEveryWidth('home', async (ui) => {
    await ui.page.goto(`${base}/`);
    await ui.page.waitForLoadState('networkidle');
  });
  app.auth.authenticated = false;
  try {
    await atEveryWidth('home-gate', async (ui) => {
      await ui.page.goto(`${base}/`);
      await ui.page.waitForLoadState('networkidle');
      await ui.page.locator('#open-claude').click();
      await ui.page.locator('#gate[open]').waitFor();
    });
  } finally {
    app.auth.authenticated = true;
  }
});
