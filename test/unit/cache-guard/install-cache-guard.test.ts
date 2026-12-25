// Cache guard installer (plans/07-cache-guard.md §3, row 10), always on a temporary --claude-dir: adds only its own
// documented settings, keeps everything else, never overwrites someone else's status line, uninstalls only itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const INSTALLER = path.resolve(import.meta.dirname, '..', '..', '..', 'scripts', 'cache-guard', 'install-cache-guard.mjs');

function sandbox(settings?: unknown) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cache-guard-install-'));
  const file = path.join(dir, 'settings.json');
  if (settings) fs.writeFileSync(file, JSON.stringify(settings, null, 2));
  const run = (...args: string[]) => {
    const r = spawnSync(process.execPath, [INSTALLER, '--claude-dir', dir, ...args], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
  };
  const read = () => JSON.parse(fs.readFileSync(file, 'utf8'));
  return { dir, file, run, read, done: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

const OWNER = {
  model: 'opus',
  permissions: { allow: ['Bash(npm test)'] },
  hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: 'node guard.mjs' }] }] },
};
type Event = 'UserPromptSubmit' | 'SessionStart';
const ourHooks = (settings: { hooks?: { [E in Event]?: { hooks: { command: string }[] }[] } }, event: Event = 'UserPromptSubmit') =>
  (settings.hooks?.[event] ?? []).flatMap((g) => g.hooks).filter((h) => h.command.includes('cache-guard/'));

test('install: copies the scripts, adds statusLine + one UserPromptSubmit hook, keeps every other setting, backs up', () => {
  const s = sandbox(OWNER);
  try {
    s.run();
    const settings = s.read();
    assert.equal(settings.model, 'opus');
    assert.deepEqual(settings.permissions, OWNER.permissions);
    assert.deepEqual(settings.hooks.PreToolUse, OWNER.hooks.PreToolUse);
    assert.match(settings.statusLine.command, /^node ".*\/hooks\/cache-guard\/cache-guard-statusline\.mjs"$/);
    assert.equal(settings.statusLine.refreshInterval, 60);
    assert.equal(ourHooks(settings).length, 1);
    assert.match(ourHooks(settings, 'SessionStart')[0]?.command ?? '', /cache-guard-session-start\.mjs/);
    for (const f of ['cache-guard-rules.mjs', 'cache-guard-state.mjs', 'cache-guard-statusline.mjs', 'cache-guard-prompt-hook.mjs']) {
      assert.ok(fs.existsSync(path.join(s.dir, 'hooks', 'cache-guard', f)), f);
    }
    assert.deepEqual(JSON.parse(fs.readFileSync(`${s.file}.before-cache-guard`, 'utf8')), OWNER);
  } finally {
    s.done();
  }
});

test('install twice: still one hook (idempotent); works without an existing settings.json', () => {
  const s = sandbox();
  try {
    s.run();
    s.run();
    assert.equal(ourHooks(s.read()).length, 1);
    assert.equal(ourHooks(s.read(), 'SessionStart').length, 1);
  } finally {
    s.done();
  }
});

test("someone else's status line is kept, and the owner is told", () => {
  const s = sandbox({ statusLine: { type: 'command', command: 'my-line.sh' } });
  try {
    assert.match(s.run(), /Another statusLine is set/);
    assert.equal(s.read().statusLine.command, 'my-line.sh');
    assert.equal(ourHooks(s.read()).length, 1);
  } finally {
    s.done();
  }
});

test('uninstall removes only the cache guard (files, statusLine, its hook) and leaves the rest', () => {
  const s = sandbox({ ...OWNER, hooks: { ...OWNER.hooks, UserPromptSubmit: [{ hooks: [{ type: 'command', command: 'mine.sh' }] }] } });
  try {
    s.run();
    s.run('--uninstall');
    const settings = s.read();
    assert.equal(settings.statusLine, undefined);
    assert.deepEqual(settings.hooks.UserPromptSubmit, [{ hooks: [{ type: 'command', command: 'mine.sh' }] }]);
    assert.deepEqual(settings.hooks.PreToolUse, OWNER.hooks.PreToolUse);
    assert.equal(fs.existsSync(path.join(s.dir, 'hooks', 'cache-guard')), false);
  } finally {
    s.done();
  }
});

test('--dry-run writes nothing', () => {
  const s = sandbox(OWNER);
  try {
    assert.match(s.run('--dry-run'), /cache-guard-statusline/);
    assert.deepEqual(s.read(), OWNER);
    assert.equal(fs.existsSync(path.join(s.dir, 'hooks')), false);
  } finally {
    s.done();
  }
});
