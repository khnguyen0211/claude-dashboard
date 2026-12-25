// Opening a terminal for Claude Code when `claude` is not installed: the dashboard says so (CLAUDE_NOT_FOUND)
// instead of opening a window where PowerShell prints "claude is not recognized" while the page reports success.
// The launch tests only run the refusing path: a passing check would open a real window.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { assertClaudeInstalled } from '../../../src/infrastructure/claude-code/claude-installed-check.ts';
import { openLoginWindow } from '../../../src/infrastructure/claude-code/claude-terminal-launcher.ts';
import { openClaudeSession } from '../../../src/infrastructure/claude-code/claude-session-opener.ts';

const SKIP = process.platform !== 'win32' && 'Windows layouts';
const notFound = (err: unknown) => (err as { code?: string }).code === 'CLAUDE_NOT_FOUND';

function emptyBinDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-no-claude-'));
  return { dir, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}

/** Runs `fn` with a PATH that has no `claude` on it (whatever spelling the platform uses), then restores it. */
async function withoutClaudeOnPath(fn: (cwd: string) => unknown) {
  const bin = emptyBinDir();
  const keys = Object.keys(process.env).filter((k) => k.toUpperCase() === 'PATH');
  const saved = keys.map((k) => [k, process.env[k]] as const);
  for (const k of keys) process.env[k] = bin.dir;
  if (keys.length === 0) process.env.PATH = bin.dir;
  try {
    await fn(bin.dir);
  } finally {
    for (const k of Object.keys(process.env).filter((key) => key.toUpperCase() === 'PATH')) delete process.env[k];
    for (const [k, v] of saved) process.env[k] = v;
    bin.cleanup();
  }
}

test('assertClaudeInstalled: refuses a PATH without claude, accepts one with it (any spelling of PATH)', { skip: SKIP }, () => {
  const bin = emptyBinDir();
  try {
    assert.throws(() => assertClaudeInstalled({ PATH: bin.dir }), notFound);
    assert.throws(() => assertClaudeInstalled({}), notFound);
    fs.writeFileSync(path.join(bin.dir, 'claude.cmd'), '@ECHO off');
    assert.doesNotThrow(() => assertClaudeInstalled({ PATH: bin.dir }));
    assert.doesNotThrow(() => assertClaudeInstalled({ Path: bin.dir }));
  } finally {
    bin.cleanup();
  }
});

test('the login window (openLoginWindow): no claude -> CLAUDE_NOT_FOUND, no window opened', { skip: SKIP }, async () => {
  await withoutClaudeOnPath(() => {
    assert.throws(() => openLoginWindow({ id: 'a', envConfigDir: null, profile: null }), notFound);
  });
});

test('Projects (openClaudeSession): no claude -> CLAUDE_NOT_FOUND, no window opened', { skip: SKIP }, async () => {
  await withoutClaudeOnPath(async (cwd) => {
    const target = { id: 'a', envConfigDir: null, profile: null };
    await assert.rejects(
      openClaudeSession({ target, session: { kind: 'new', sessionId: crypto.randomUUID() }, cwd, title: 't', terminal: 'powershell' }),
      notFound,
    );
  });
});

test('a missing folder is still reported first (the owner fixes the path before installing anything)', { skip: SKIP }, async () => {
  await withoutClaudeOnPath(async () => {
    const cwd = path.join(os.tmpdir(), `cad-missing-${crypto.randomUUID()}`);
    const target = { id: 'a', envConfigDir: null, profile: null };
    await assert.rejects(openClaudeSession({ target, session: { kind: 'choose' }, cwd, title: 't', terminal: 'powershell' }), {
      code: 'WORK_DIR_NOT_FOUND',
    });
  });
});
