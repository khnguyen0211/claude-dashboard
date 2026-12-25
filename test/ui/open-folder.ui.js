// "Open Claude" / "Resume a session" (decision 92, plans/16 §7), in a real browser on the real API (sandbox): nothing opens before
// a folder is chosen; the computer's folder dialog, a project in one click, a pasted path; the home folder is refused; the
// machine's account is chosen, another one can be; the last folder is offered next time. Screenshots in test-output/ui/.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ACCOUNTS, seedDay } from './support/seed.js';
import { Sandbox } from '../support/sandbox.js';

const { WIDTHS, launchBrowser, openPage } = await import('./support/ui-browser.js');
const sandbox = new Sandbox().activate();
const { startTestServer, fakeFolderPicker, waitFor } = await import('../support/test-server.js');
const folderPicker = fakeFolderPicker();
let app;
let browser;
let base;
const work = (name) => path.join(sandbox.home, 'work', name);

before(async () => {
  app = await startTestServer({ folderPicker });
  base = `http://localhost:${app.port}`;
  browser = await launchBrowser();
  await seedDay(app, sandbox);
  sandbox.writeFile(path.join(sandbox.vault('b').dir, '.merged-into-live.json'), {});
  fs.mkdirSync(work('not-a-project'), { recursive: true });
});
after(async () => {
  await browser?.close();
  await app.close();
  sandbox.dispose();
});

const popup = (ui) => ui.page.locator('#launch-dialog[open]');
async function overview(options = {}) {
  const ui = await openPage(browser, { width: 1366, height: 768, ...options });
  await ui.page.goto(`${base}/manage/`);
  await ui.page.locator('[data-act="run"]').waitFor();
  return ui;
}
async function click(ui, act) {
  await ui.page.locator(`[data-act="${act}"]`).first().click();
  await popup(ui).waitFor();
}

for (const colorScheme of ['light', 'dark']) {
  test(`the popup at every width, ${colorScheme}: nothing chosen yet, then a folder`, async () => {
    const results = await Promise.allSettled(
      WIDTHS.map(async (size) => {
        const ui = await overview({ ...size, colorScheme });
        try {
          await click(ui, 'run');
          assert.equal(await ui.page.locator('#la-open').isDisabled(), true, 'no folder, nothing to open');
          await ui.check(`open-folder-empty-${colorScheme}-${size.name}`);
          await popup(ui).locator('.fs-row', { hasText: 'landing-site' }).click();
          await ui.page.locator('#la-open:enabled').waitFor();
          await ui.check(`open-folder-chosen-${colorScheme}-${size.name}`);
        } finally {
          await ui.close();
        }
      }),
    );
    assert.deepEqual(
      results.filter((r) => r.status === 'rejected').map((r) => r.reason.message),
      [],
    );
  });
}

test('browse to a folder, the machine account by default; next time that folder is there and Enter opens it', async () => {
  const ui = await overview();
  try {
    const before = app.opened.length;
    folderPicker.next = work('not-a-project');
    await click(ui, 'run');
    await ui.page.locator('#la-browse').click();
    await ui.page.locator('#la-open:enabled').waitFor();
    assert.equal(await popup(ui).locator('.pf-folder b').textContent(), 'not-a-project');
    assert.equal(await popup(ui).locator('.la-row:has(input:checked)').getAttribute('data-account'), 'a');
    await ui.page.locator('#la-open').click();
    await ui.page.locator('#toast.show', { hasText: 'Đã mở Claude tại not-a-project' }).waitFor();
    const first = app.opened.at(-1);
    assert.deepEqual([first.cwd, first.session.kind, first.target.envConfigDir], [work('not-a-project'), 'new', null]);

    await click(ui, 'continue');
    await ui.page.locator('#la-open:enabled').waitFor();
    await ui.page.keyboard.press('Enter');
    await waitFor(() => app.opened.length === before + 2, 'opened in the last folder');
    assert.deepEqual([app.opened.at(-1).cwd, app.opened.at(-1).session], [work('not-a-project'), { kind: 'choose' }]);
    await ui.check('open-folder-opened');
  } finally {
    await ui.close();
  }
});

test('another account, side by side; the home folder and a whole drive are refused with the reason', async () => {
  const ui = await overview({ allowHttpErrors: ['/api/projects/inspect'] });
  try {
    const before = app.opened.length;
    await click(ui, 'run');
    await ui.page.locator('#la-type').click();
    for (const bad of [sandbox.home, path.parse(sandbox.home).root]) {
      await ui.page.locator('#la-path').fill(bad);
      await ui.page.locator('#la-status.error', { hasText: 'hãy chọn đúng thư mục làm việc' }).waitFor();
      assert.equal(await ui.page.locator('#la-open').isDisabled(), true);
    }
    await ui.check('open-folder-refused');
    await ui.page.locator('#la-path').fill(work('landing-site'));
    await ui.page.locator('#la-open:enabled').waitFor();
    await popup(ui).locator('[data-account="b"]').click();
    await ui.page.locator('#la-open').click();
    await ui.page.locator('#toast.show', { hasText: ACCOUNTS.ready.email }).waitFor();
    assert.equal(app.opened.length, before + 1);
    assert.equal(app.opened.at(-1).target.envConfigDir, sandbox.vault('b').dir);
  } finally {
    await ui.close();
  }
});

test('a remembered folder that is gone, or the home folder an older version kept, is not offered; Cancel opens nothing', async () => {
  for (const cwd of [work('old-site'), sandbox.home]) {
    const ui = await overview({ allowHttpErrors: ['/api/projects/inspect'], localStorage: { cwd } });
    try {
      const before = app.opened.length;
      await click(ui, 'run');
      assert.equal(await popup(ui).locator('.pf-folder').count(), 0);
      assert.equal(await ui.page.locator('#la-status').textContent(), '');
      assert.equal(await ui.page.locator('#la-open').isDisabled(), true);
      await ui.page.locator('#la-cancel').click();
      await popup(ui).waitFor({ state: 'detached' });
      assert.equal(app.opened.length, before);
    } finally {
      await ui.close();
    }
  }
});
