// Characterization (plan 08 row 4): every page leaves the server already in the owner's UI and colour mode — the public
// home page too, even without a session — and with only that UI's stylesheets.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Sandbox } from '../support/sandbox.js';

const sandbox = new Sandbox().activate();
const { startTestServer } = await import('../support/test-server.js');
let app;

before(async () => {
  app = await startTestServer();
});
after(async () => {
  await app.close();
  sandbox.dispose();
});

const PAGES = ['/', '/manage/', '/manage/projects/', '/manage/projects/detail/?id=x'];

async function page(path) {
  const res = await app.get(path);
  assert.equal(res.status, 200, path);
  return res.body;
}

test('pages: "Bầu trời" following Windows until the owner chooses; only its stylesheets', async () => {
  for (const path of PAGES) {
    const html = await page(path);
    assert.match(html, /<html lang="vi" data-ui="sky" data-mode="system">/, path);
    assert.match(html, /href="\/theme\.css" data-ui="sky"/, path);
    assert.doesNotMatch(html, /data-ui="console"/, `${path}: no console stylesheet`);
    assert.match(html, /<script src="\/dist\/appearance-boot\.js"><\/script>/, `${path}: light / dark before the first paint`);
  }
});

test('pages: a saved choice is on every page at the next load, the public home page included', async () => {
  await app.post('/api/settings', { ui: 'console', mode: 'dark' });
  try {
    for (const path of PAGES) {
      const html = await page(path);
      assert.match(html, /<html lang="vi" data-ui="console" data-mode="dark">/, path);
      assert.match(html, /console-tokens\.css" data-ui="console"/, path);
      assert.doesNotMatch(html, /data-ui="sky"/, `${path}: no "Bầu trời" stylesheet`);
    }
    app.auth.authenticated = false;
    assert.match(await page('/'), /data-ui="console" data-mode="dark"/, 'locked home page');
  } finally {
    app.auth.authenticated = true;
    await app.post('/api/settings', { ui: 'sky', mode: 'system' });
  }
});

test('fonts of "Bàn điều khiển" are served as woff2', async () => {
  const res = await app.get('/fonts/console/space-grotesk-latin.woff2');
  assert.deepEqual([res.status, res.headers['content-type']], [200, 'font/woff2']);
});
