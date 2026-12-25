// Plan 11 row 2: the same page address opens the page of the UI the owner chose.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { homePage, uiPage } from '../../../src/interfaces/http/ui-pages.ts';

test('"Hải đăng" answers its page addresses with its own files', () => {
  assert.deepEqual(uiPage('admin', ''), { file: 'admin' });
  for (const page of ['accounts', 'projects', 'projects/detail', 'usage'])
    assert.deepEqual(uiPage('admin', page), { file: `admin/${page}` });
});

test('"Hải đăng" has a home page of its own (plan 12)', () => {
  assert.equal(homePage('admin'), 'admin/home.html');
  for (const ui of ['sky', 'console'] as const) assert.equal(homePage(ui), 'home.html');
});

test('scripts and stylesheets are the same file in every UI', () => {
  for (const ui of ['sky', 'console', 'admin'] as const) {
    for (const file of ['dist/admin.js', 'admin/admin-shell.css', 'page-frame.css']) assert.deepEqual(uiPage(ui, file), { file });
  }
});

test('the other UIs keep their pages; an address only "Hải đăng" has leads to their first page', () => {
  for (const ui of ['sky', 'console'] as const) {
    assert.deepEqual(uiPage(ui, ''), { file: '' });
    assert.deepEqual(uiPage(ui, 'projects/detail'), { file: 'projects/detail' });
    for (const page of ['accounts', 'usage']) assert.deepEqual(uiPage(ui, page), { redirect: '/manage/' });
  }
});
