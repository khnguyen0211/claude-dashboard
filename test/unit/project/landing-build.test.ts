// Plan 17 row 1: what is published. Both languages are complete pages, every file they name is there, every address is relative (the site
// lives in a folder of github.io and also opens from disk), and nothing is fetched from anywhere else.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildLanding } from '../../../scripts/build/build-landing.mjs';

const PAGES = ['index.html', 'vi/index.html'];
const SITE = 'https://khnguyen0211.github.io/claude-dashboard/';
let out = '';
const read = (file: string): string => fs.readFileSync(path.join(out, file), 'utf8');

before(async () => {
  out = await buildLanding(fs.mkdtempSync(path.join(os.tmpdir(), 'cad-landing-')));
});
after(() => fs.rmSync(out, { recursive: true, force: true }));

test('two whole pages, each in its language', () => {
  for (const [file, language, words] of [
    ['index.html', 'en', 'The light stays on.'],
    ['vi/index.html', 'vi', 'Đèn vẫn sáng.'],
  ] as const) {
    const html = read(file);
    assert.match(html, new RegExp(`<html lang="${language}"`));
    assert.ok(html.includes(words), `${file}: ${words}`);
    assert.doesNotMatch(html, /\{\{|\}\}|<!-- section/, `${file}: nothing left to fill in`);
    for (const id of ['top', 'night', 'projects', 'seasons', 'tokens', 'install'])
      assert.ok(html.includes(`id="${id}"`), `${file}: #${id}`);
  }
  assert.doesNotMatch(read('index.html').replace(/<[^>]*>/g, ''), /[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i);
});

test('every file a page or the stylesheet names is there, by a relative address', () => {
  for (const page of PAGES) {
    const refs = [...read(page).matchAll(/\s(?:src|href)="([^"#]+)(?:#[^"]*)?"/g)].map((m) => m[1] ?? '').filter((r) => !/^https:/.test(r));
    assert.ok(refs.length >= 5, 'found the addresses');
    for (const ref of refs) {
      assert.doesNotMatch(ref, /^\//, `${page}: ${ref} would leave the site's folder`);
      assert.ok(fs.existsSync(path.join(out, path.dirname(page), ref)), `${page}: ${ref}`);
    }
  }
  const files = [...read('assets/landing.css').matchAll(/url\(["']?([^"')]+)/g)].map((m) => m[1] ?? '');
  assert.ok(files.length >= 14, 'fonts and pictures');
  for (const file of files) assert.ok(fs.existsSync(path.join(out, 'assets', file)), `landing.css: ${file}`);
  for (const [, file = ''] of read('index.html').matchAll(new RegExp(`content="${SITE}([^"]+)"`, 'g')))
    assert.ok(fs.existsSync(path.join(out, file)), file);
});

test('nothing is fetched from another place; links lead only to the site itself and the source', () => {
  for (const page of PAGES) {
    const html = read(page);
    assert.doesNotMatch(html, /<(?:script|img|iframe)[^>]+src="https?:|<link rel="stylesheet" href="https?:/);
    for (const [, url = ''] of html.matchAll(/href="(https?:[^"]+)"/g))
      assert.ok(url.startsWith(SITE) || url === 'https://github.com/khnguyen0211/claude-dashboard', url);
  }
  assert.doesNotMatch(read('assets/landing.css'), /https?:/);
});

test('the sample screens carry nobody: example addresses and a made-up folder only', () => {
  for (const file of [...PAGES, 'assets/landing.js']) {
    const text = read(file);
    for (const [mail] of text.matchAll(/[\w.]+@[\w-]+\.[\w.]+/g)) assert.match(mail, /@example\.com$/, `${file}: ${mail}`);
    for (const [, user] of text.matchAll(/C:\\Users\\(\w+)/g)) assert.equal(user, 'owner', file);
  }
});
