// Owner's rule: every Claude Code session this project starts uses --dangerously-skip-permissions.
// Guards every launch path so a new mode or script line cannot silently drop the flag.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SKIP_PERMISSIONS_FLAG } from '../lib/accounts/claude-launch-flags.js';
import { MODES, commandFor } from '../lib/accounts/claude-terminal-launcher.js';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

test('the flag is the one Claude Code documents', () => {
  assert.equal(SKIP_PERMISSIONS_FLAG, '--dangerously-skip-permissions');
});

test('every terminal mode (run, continue, login) starts claude with the flag', () => {
  for (const [mode, spec] of Object.entries(MODES)) {
    assert.match(spec.cmd, /^claude --dangerously-skip-permissions\b/, `mode ${mode}`);
    assert.match(commandFor(mode, os.tmpdir()), /^claude --dangerously-skip-permissions\b/, `mode ${mode} (resolved)`);
  }
});

test('claude -p runs (usage limits, "Bắt đầu phiên") pass the flag', () => {
  const src = fs.readFileSync(path.join(ROOT, 'lib', 'accounts', 'claude-print-runner.js'), 'utf8');
  assert.match(src, /spawn\('claude', \[\.\.\.args, SKIP_PERMISSIONS_FLAG,/);
});

test('every claude invocation in claude-switch.ps1 passes $skip, and $skip is the flag', () => {
  const ps1 = fs.readFileSync(path.join(ROOT, 'scripts', 'claude-switch.ps1'), 'utf8');
  assert.match(ps1, /\$skip = '--dangerously-skip-permissions'/);
  const code = ps1.split(/\r?\n/).filter((line) => !line.trim().startsWith('#'));
  const calls = code.flatMap((line) => line.match(/(?:^\s*|[{;]\s*)claude\s[^;}]*/g) || []);
  assert.ok(calls.length >= 3, 'expected the -New, -Session/resume and new-conversation calls');
  for (const call of calls) assert.match(call, /claude \$skip\b/, `missing $skip: ${call.trim()}`);
});
