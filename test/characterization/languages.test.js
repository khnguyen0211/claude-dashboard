// Plan 12 rows 2-3: the owner's language on every page and in every error of the server. English until they choose.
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
const VIETNAMESE = /[ăâđêôơưáàảãạắằẳẵặấầẩẫậéèẻẽẹếềểễệíìỉĩịóòỏõọốồổỗộớờởỡợúùủũụứừửữựýỳỷỹỵ]/i;
/** What the owner reads: the page without its comments. */
const visible = (html) => html.replace(/<!--[\s\S]*?-->/g, '');

test('pages: no choice yet = English; no placeholder left, no Vietnamese in the fixed texts of any UI', async () => {
  for (const ui of ['admin', 'sky', 'console']) {
    await app.post('/api/settings', { ui });
    for (const path of ui === 'admin' ? PAGES : ['/', '/manage/', '/manage/projects/', '/manage/projects/detail/?id=x']) {
      const { body } = await app.get(path);
      assert.match(body, /<html lang="en"/, `${ui} ${path}`);
      assert.doesNotMatch(body, /\{\{/, `${ui} ${path}: a text without its language chosen`);
      assert.doesNotMatch(visible(body), VIETNAMESE, `${ui} ${path}`);
    }
  }
  await app.post('/api/settings', { ui: 'admin' });
});

test('pages: Vietnamese once chosen, saved with the other settings', async () => {
  assert.equal((await app.post('/api/settings', { language: 'vi' })).body.language, 'vi');
  try {
    for (const path of PAGES) assert.match((await app.get(path)).body, /<html lang="vi"/, path);
    assert.match((await app.get('/manage/')).body, /<h1>Tổng quan<\/h1>/);
  } finally {
    await app.post('/api/settings', { language: 'en' });
  }
  assert.match((await app.get('/manage/')).body, /<h1>Overview<\/h1>/);
});

test('locked home page: it shows the language and light / dark its address asks for; the other pages ignore it, nothing is saved', async () => {
  app.auth.authenticated = false;
  try {
    assert.match((await app.get('/?language=vi&mode=dark')).body, /<html lang="vi" data-ui="admin" data-mode="dark">/);
    assert.match((await app.get('/?language=xx&mode=%22onload')).body, /<html lang="en" data-ui="admin" data-mode="system">/);
  } finally {
    app.auth.authenticated = true;
  }
  assert.match((await app.get('/manage/?language=vi&mode=dark')).body, /<html lang="en" data-ui="admin" data-mode="system">/);
  assert.equal((await app.get('/api/settings')).body.language, 'en');
});

test('errors: in the owner\'s language, with the same code', async () => {
  const read = async () => (await app.get('/api/accounts/nobody/limits')).body;
  const en = await read();
  assert.doesNotMatch(en.error, VIETNAMESE);
  await app.post('/api/settings', { language: 'vi' });
  try {
    const vi = await read();
    assert.match(vi.error, VIETNAMESE);
    assert.equal(vi.code, en.code);
  } finally {
    await app.post('/api/settings', { language: 'en' });
  }
});
