import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findProjectRoot, assertUsableProjectDir } from '../../../src/infrastructure/claude-code/project-memory-files.ts';
import { projectSlug as claudeProjectSlug, projectDirsFor } from '../../../src/infrastructure/claude-code/claude-project-dirs.ts';

const accountProjectDir = (configDir, root) => projectDirsFor(path.join(configDir, 'projects'), root)[0] ?? null;
import { mergeMemoryDirs, countMemoryFiles } from '../../../src/infrastructure/claude-code/claude-memory-merge.ts';
import { homeDir } from '../../../src/infrastructure/system/home-dir.ts';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'pm-'));
const write = (dir, name, text) => {
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, name), text);
};

test('slug matches the folder names Claude Code uses under projects/', () => {
  assert.equal(claudeProjectSlug('C:\\Users\\owner\\OneDrive\\Desktop\\Hiptech\\claude-custom'), 'C--Users-owner-OneDrive-Desktop-Hiptech-claude-custom');
});

test('project root is the enclosing git repo, otherwise the folder itself', () => {
  const root = tmp();
  try {
    fs.mkdirSync(path.join(root, 'repo', '.git'), { recursive: true });
    fs.mkdirSync(path.join(root, 'repo', 'src', 'deep'), { recursive: true });
    assert.deepEqual(findProjectRoot(path.join(root, 'repo', 'src', 'deep')), { root: path.join(root, 'repo'), isGitRepo: true });
    fs.mkdirSync(path.join(root, 'plain'));
    assert.equal(findProjectRoot(path.join(root, 'plain')).isGitRepo, false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('finds an account project dir case-insensitively', () => {
  const cfg = tmp();
  try {
    const project = 'C:\\Work\\App';
    fs.mkdirSync(path.join(cfg, 'projects', claudeProjectSlug(project).toLowerCase()), { recursive: true });
    assert.ok(accountProjectDir(cfg, project));
    assert.equal(accountProjectDir(cfg, 'C:\\Other'), null);
  } finally {
    fs.rmSync(cfg, { recursive: true, force: true });
  }
});

// The app's home (CAD_HOME in a sandboxed shell), the one the code compares with.
test('rejects home, drive roots and relative paths as projects', () => {
  fs.mkdirSync(homeDir(), { recursive: true }); // a sandbox home may not exist yet (no-op for the real one)
  assert.throws(() => assertUsableProjectDir(homeDir()), { code: 'PROJECT_DIR_IS_HOME' });
  assert.throws(() => assertUsableProjectDir(path.parse(homeDir()).root), { code: 'PROJECT_DIR_IS_DRIVE_ROOT' });
  assert.throws(() => assertUsableProjectDir('relative/dir'), { code: 'PROJECT_PATH_NOT_ABSOLUTE' });
});

test('merges account memories without losing anything', () => {
  const root = tmp();
  try {
    const a = path.join(root, 'a');
    const b = path.join(root, 'b');
    const target = path.join(root, 'shared');
    write(a, 'MEMORY.md', '- [Phone](user-phone.md) — phone\n');
    write(a, 'user-phone.md', 'phone A');
    write(a, 'same.md', 'identical');
    write(b, 'MEMORY.md', '- [Phone](user-phone.md) — phone\n- [Same](same.md) — same\n');
    write(b, 'user-phone.md', 'phone B (different)');
    write(b, 'same.md', 'identical');

    const s = mergeMemoryDirs([{ dir: a, label: 'a' }, { dir: b, label: 'acc-2' }], target);

    assert.deepEqual(s.copied.sort(), ['same.md', 'user-phone.md']);
    assert.deepEqual(s.skippedIdentical, ['same.md']);
    assert.deepEqual(s.keptBoth, ['user-phone.from-acc-2.md']);
    assert.equal(fs.readFileSync(path.join(target, 'user-phone.md'), 'utf8'), 'phone A');
    assert.equal(fs.readFileSync(path.join(target, 'user-phone.from-acc-2.md'), 'utf8'), 'phone B (different)');
    const index = fs.readFileSync(path.join(target, 'MEMORY.md'), 'utf8');
    assert.equal(index.match(/\(user-phone\.md\)/g).length, 1); // no duplicate index lines
    assert.match(index, /user-phone\.from-acc-2\.md/);
    assert.equal(countMemoryFiles(target), 3);

    // Re-running is idempotent
    const again = mergeMemoryDirs([{ dir: a, label: 'a' }, { dir: b, label: 'acc-2' }], target);
    assert.equal(again.copied.length, 0);
    assert.equal(again.indexLinesAdded, 0);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
