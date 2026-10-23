// Owner's rule: every Claude Code session this project starts uses --dangerously-skip-permissions.
// Guards every launch path so a new mode or script line cannot silently drop the flag.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SKIP_PERMISSIONS_FLAG } from '../../../src/infrastructure/claude-code/claude-launch-flags.ts';
import { MODES } from '../../../src/infrastructure/claude-code/claude-terminal-launcher.ts';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

test('the flag is the one Claude Code documents', () => {
  assert.equal(SKIP_PERMISSIONS_FLAG, '--dangerously-skip-permissions');
});

test('every terminal mode (run, continue, login) starts claude with the flag', () => {
  for (const [mode, spec] of Object.entries(MODES)) {
    assert.match(spec.cmd, /^claude --dangerously-skip-permissions\b/, `mode ${mode}`);
  }
});

test('"Tiếp tục session" opens Claude Code\'s own picker (--resume without an id): nothing guesses the latest (decision 53)', () => {
  assert.equal(MODES.continue.cmd, 'claude --dangerously-skip-permissions --resume');
});

// claude -p runs (usage limits, "Bắt đầu phiên"): checked on the real argument list in
// claude-cli-runner.test.ts and in the characterization tests (fake claude records every call).

test('every claude invocation in claude-switch.ps1 passes $skip, and $skip is the flag', () => {
  const ps1 = fs.readFileSync(path.join(ROOT, 'scripts', 'claude-switch.ps1'), 'utf8');
  assert.match(ps1, /\$skip = '--dangerously-skip-permissions'/);
  const code = ps1.split(/\r?\n/).filter((line) => !line.trim().startsWith('#'));
  const calls = code.flatMap((line) => line.match(/(?:^\s*|[{;]\s*)claude\s[^;}]*/g) || []);
  assert.ok(calls.length >= 3, 'expected the -New, -Session and /resume picker calls');
  assert.doesNotMatch(ps1, /ClaudeSwitchCli pick\b/, 'nothing picks "the latest" conversation (decision 53)');
  for (const call of calls) assert.match(call, /claude \$skip\b/, `missing $skip: ${call.trim()}`);
});
