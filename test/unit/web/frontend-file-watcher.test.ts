import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isIgnoredChange, watchFrontendFiles } from '../../../src/infrastructure/web/frontend-file-watcher.ts';

test('editor noise is ignored: dotfiles, backups, atomic-write temp files', () => {
  for (const f of ['.app.js.swp', 'sub/.hidden', 'app.js~', 'page.md.1234.tmp']) assert.equal(isIgnoredChange(f), true, f);
  for (const f of ['app.js', 'sub\\styles.css', 'handbook/01-a.md']) assert.equal(isIgnoredChange(f), false, f);
  assert.equal(isIgnoredChange(null), false);
});

test('a burst of changes in one area is reported once', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-watch-'));
  const reports: string[][] = [];
  const stop = watchFrontendFiles({ dashboard: dir, missing: path.join(dir, 'nope') }, (areas) => reports.push(areas));
  try {
    for (let i = 0; i < 5; i++) fs.writeFileSync(path.join(dir, `f${i}.js`), String(i));
    await new Promise((r) => setTimeout(r, 600));
    assert.deepEqual(reports, [['dashboard']]);
  } finally {
    stop();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
