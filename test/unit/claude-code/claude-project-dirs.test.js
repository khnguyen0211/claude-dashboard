import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { projectDirsFor, projectSlug } from '../../../src/infrastructure/claude-code/claude-project-dirs.ts';

test('a folder\'s transcript folders are found whatever the case; none when the projects folder is missing', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'slug-'));
  try {
    const cwd = path.join(root, 'My Project');
    const dir = path.join(root, 'projects', projectSlug(cwd).toLowerCase()); // case differs on purpose
    fs.mkdirSync(dir, { recursive: true });
    assert.deepEqual(projectDirsFor(path.join(root, 'projects'), cwd), [dir]);
    assert.deepEqual(projectDirsFor(path.join(root, 'missing'), cwd), []);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('slug replaces every non-alphanumeric character', () => {
  assert.equal(projectSlug('C:\\a b\\c.d').replace(/^.*?C/, 'C'), 'C--a-b-c-d');
});
