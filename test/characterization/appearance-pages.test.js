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

test('pages: "Hải đăng" in English, following Windows, until the owner chooses (decisions 72-74); only its stylesheets', async () => {
  for (const path of PAGES) {
    const html = await page(path);
    assert.match(html, /<html lang="en" data-ui="admin" data-mode="system">/, path);
    assert.match(html, /href="\/admin\/admin-tokens\.css"/, path);
    assert.doesNotMatch(html, /data-ui="(sky|console)"/, `${path}: no stylesheet of another UI`);
    assert.match(html, /<script src="\/dist\/appearance-boot\.js"><\/script>/, `${path}: light / dark before the first paint`);
  }
});

test('pages: "Bầu trời" chosen: only its stylesheets', async () => {
  await app.post('/api/settings', { ui: 'sky', language: 'vi' });
  for (const path of PAGES) {
    const html = await page(path);
    assert.match(html, /<html lang="vi" data-ui="sky" data-mode="system">/, path);
    assert.match(html, /href="\/theme\.css" data-ui="sky"/, path);
    assert.doesNotMatch(html, /data-ui="(console|admin)"/, `${path}: no stylesheet of another UI`);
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

test('"Hải đăng": its own pages behind the same addresses, only its stylesheets; its extra addresses lead other UIs home (plan 11 rows 2-3)', async () => {
  await app.post('/api/settings', { ui: 'sky', mode: 'system' });
  for (const path of ['/manage/accounts/', '/manage/usage/']) {
    const res = await app.get(path);
    assert.deepEqual([res.status, res.headers.location], [302, '/manage/'], `${path} in "Bầu trời"`);
  }
  await app.post('/api/settings', { ui: 'admin', mode: 'light' });
  try {
    for (const path of [...PAGES, '/manage/accounts/', '/manage/usage/']) {
      const html = await page(path);
      assert.match(html, /<html lang="vi" data-ui="admin" data-mode="light">/, path);
      assert.match(html, /href="\/admin\/admin-tokens\.css"/, path);
      assert.doesNotMatch(html, /data-ui="(sky|console)"/, `${path}: no stylesheet of another UI`);
      if (path !== '/') assert.match(html, /<admin-side>/, `${path}: the side menu`);
      assert.match(html, /<script src="\/dist\/appearance-boot\.js"><\/script>/, path);
    }
  } finally {
    await app.post('/api/settings', { ui: 'sky', mode: 'system' });
  }
});

test('fonts of "Bàn điều khiển" are served as woff2', async () => {
  const res = await app.get('/fonts/console/space-grotesk-latin.woff2');
  assert.deepEqual([res.status, res.headers['content-type']], [200, 'font/woff2']);
});

test('one icon for the whole app (decision 77): every page of every UI uses the same file, in the tab and in its frame', async () => {
  try {
    for (const ui of ['admin', 'sky', 'console']) {
      await app.post('/api/settings', { ui });
      for (const path of [...PAGES, ...(ui === 'admin' ? ['/manage/accounts/', '/manage/usage/'] : [])]) {
        const html = await page(path);
        assert.deepEqual([...new Set(html.match(/\/icons\/[\w.-]+/g))], ['/icons/app.svg'], `${ui} ${path}`);
        assert.match(html, /<link rel="icon" type="image\/svg\+xml" href="\/icons\/app\.svg">/, `${ui} ${path}`);
      }
    }
  } finally {
    await app.post('/api/settings', { ui: 'sky' });
  }
  assert.equal((await app.get('/icons/app.svg')).status, 200);
});
