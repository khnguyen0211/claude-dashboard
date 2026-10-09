import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { HandbookPageStore } from '../../../src/infrastructure/persistence/handbook-page-store.ts';
import { nextPageId, pageTitle, slugify } from '../../../src/domain/handbook/handbook-page.ts';

function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-hb-'));
  return { dir, store: new HandbookPageStore(dir), cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

test('page rules: title from the first heading, ASCII slug, numbered ids', () => {
  assert.equal(pageTitle('intro\n# Tổng quan  \n## x', 'p'), 'Tổng quan');
  assert.equal(pageTitle('no heading', '07-x'), '07-x');
  assert.equal(slugify('Đường dẫn & Memory'), 'duong-dan-memory');
  assert.equal(slugify('!!!'), 'trang');
  assert.equal(nextPageId(['01-a', '07-b', 'notes'], 'Mẹo dùng Git!'), '08-meo-dung-git');
  assert.equal(nextPageId([], 'x'), '01-x');
});

test('lists, creates and saves pages without overwriting outside edits', () => {
  const t = setup();
  try {
    fs.writeFileSync(path.join(t.dir, '01-tong-quan.md'), '# Tổng quan\n\nnội dung\n');
    fs.writeFileSync(path.join(t.dir, 'Bad Name.md'), 'ignored');
    assert.deepEqual(t.store.list(), [{ id: '01-tong-quan', title: 'Tổng quan' }]);

    const page = t.store.create('Mẹo dùng Git!');
    assert.deepEqual([page.id, page.title, page.content], ['02-meo-dung-git', 'Mẹo dùng Git!', '# Mẹo dùng Git!\n\n']);

    const saved = t.store.save(page.id, '# Mẹo dùng Git!\r\n\r\n- tip\r\n', page.version);
    assert.equal(saved.content, '# Mẹo dùng Git!\n\n- tip\n', 'CRLF normalized');
    assert.notEqual(saved.version, page.version);
    // An editor holding the old version must not overwrite the newer content
    assert.throws(() => t.store.save(page.id, 'stale', page.version), { code: 'PAGE_VERSION_CONFLICT' });
    assert.equal(t.store.read(page.id).content, '# Mẹo dùng Git!\n\n- tip\n');
  } finally {
    t.cleanup();
  }
});

test('invalid input never touches the disk', () => {
  const t = setup();
  try {
    assert.throws(() => t.store.read('../secret'), { code: 'INVALID_PAGE_ID' });
    assert.throws(() => t.store.read('missing'), { code: 'PAGE_NOT_FOUND' });
    assert.throws(() => t.store.create('   '), { code: 'INVALID_PAGE_TITLE' });
    assert.throws(() => t.store.create('x'.repeat(121)), { code: 'INVALID_PAGE_TITLE' });
    const page = t.store.create('Một');
    assert.throws(() => t.store.save(page.id, 'x'.repeat(200_001), page.version), { code: 'INVALID_PAGE_CONTENT' });
    assert.throws(() => t.store.save(page.id, 42, page.version), { code: 'INVALID_PAGE_CONTENT' });
    assert.deepEqual(fs.readdirSync(t.dir), ['01-mot.md']);
  } finally {
    t.cleanup();
  }
});
