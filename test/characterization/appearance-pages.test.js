// Characterization (plans 08, 12): every page leaves the server already in the owner's colour mode and language — the public home
// page too, even without a session — with its own stylesheets and the app's one icon.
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

const PAGES = ['/', '/manage/', '/manage/accounts/', '/manage/projects/', '/manage/projects/detail/?id=x', '/manage/usage/'];

async function page(path) {
  const res = await app.get(path);
  assert.equal(res.status, 200, path);
  return res.body;
}

test('pages: English, following Windows, until the owner chooses (decisions 74, 79)', async () => {
  for (const path of PAGES) {
    const html = await page(path);
    assert.match(html, /<html lang="en" data-mode="system" data-scenery="auto">/, path);
    assert.match(html, /<script src="\/dist\/appearance-boot\.js"><\/script>/, `${path}: light / dark before the first paint`);
    if (path !== '/') assert.match(html, /<admin-side>/, `${path}: the side menu`);
  }
});

test('pages: a saved choice is on every page at the next load, the public home page included', async () => {
  await app.post('/api/settings', { mode: 'dark', language: 'vi' });
  try {
    for (const path of PAGES) assert.match(await page(path), /<html lang="vi" data-mode="dark" data-scenery="auto">/, path);
    app.auth.authenticated = false;
    assert.match(await page('/'), /<html lang="vi" data-mode="dark" data-scenery="auto">/, 'locked home page');
  } finally {
    app.auth.authenticated = true;
    await app.post('/api/settings', { mode: 'system', language: 'en' });
  }
});

test('every stylesheet, font and icon a page asks for is served', async () => {
  const asked = new Set();
  for (const path of PAGES) for (const [, url] of (await page(path)).matchAll(/(?:href|src)="(\/[^"]+\.(?:css|svg))"/g)) asked.add(url);
  for (const css of [...asked].filter((u) => u.endsWith('.css'))) {
    for (const [, url] of (await page(css)).matchAll(/url\((\/[^)]+)\)/g)) asked.add(url);
  }
  assert.ok(asked.size > 20, 'found them');
  for (const url of asked) {
    const res = await app.get(url);
    assert.equal(res.status, 200, url);
    if (url.endsWith('.woff2')) assert.equal(res.headers['content-type'], 'font/woff2', url);
  }
});

test('one icon for the whole app (decision 77), in the tab and in the frame', async () => {
  for (const path of PAGES) {
    const html = await page(path);
    assert.deepEqual([...new Set(html.match(/\/icons\/[\w.-]+/g))], ['/icons/app.svg'], path);
    assert.match(html, /<link rel="icon" type="image\/svg\+xml" href="\/icons\/app\.svg">/, path);
  }
});

test('a choice of the removed UIs is refused, and one saved earlier changes nothing (decision 79)', async () => {
  const res = await app.post('/api/settings', { ui: 'sky' });
  assert.deepEqual([res.status, res.body.code], [400, 'SETTING_INVALID']);
  sandbox.db().run("INSERT INTO app_settings (key, value, updated_at) VALUES ('ui', '\"sky\"', '2026-10-29T00:00:00Z')");
  assert.deepEqual((await app.get('/api/settings')).body, { terminal: 'powershell', mode: 'system', language: 'en', scenery: 'auto' });
  assert.match(await page('/manage/'), /<admin-side>/);
});
