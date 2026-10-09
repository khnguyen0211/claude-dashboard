// Opt-in: does real Claude Code run tools WITHOUT asking when we start it? (`npm run test:real-claude`)
// Scenario (owner's): create a file with "abcd", read it, write more into it, read it again, delete it,
// open https://www.google.com. Claude itself reports any prompt: the `system/init` message carries
// `permissionMode`, and with `--permission-prompts none` "anything that would prompt is denied
// automatically" and listed in the result's `permission_denials` (claude --help, Claude Code 2.1.292).
// Uses Haiku; a few cents per run. Stops no process: safe to run while other sessions are open.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { SKIP_PERMISSIONS_FLAG } from '../../lib/accounts/claude-launch-flags.js';
import { claudeEnvFor } from '../../lib/accounts/claude-cli-env.js';
import { SKIP_UNLESS_WINDOWS as SKIP } from './real-claude-helpers.js';
import { setupToolWorkspace, scenarioPrompt, DONE } from './tool-workspace.js';

/** Runs one `claude -p` (prompt on stdin, so no shell quoting): its stream-json messages + stderr + exit code. */
function runPrint({ ws, args }) {
  return new Promise((resolve, reject) => {
    const base = ['-p', '--model', 'haiku', '--output-format', 'stream-json', '--verbose', '--no-session-persistence', '--permission-prompts', 'none'];
    const proc = spawn('claude', [...base, ...args], { cwd: ws.cwd, shell: true, windowsHide: true, env: claudeEnvFor({ envConfigDir: null }) });
    let out = '';
    let err = '';
    proc.stdout.on('data', (c) => { out += c; });
    proc.stderr.on('data', (c) => { err += c; });
    proc.on('error', reject);
    proc.on('close', (code) => resolve({
      messages: out.split(/\r?\n/).filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }),
      stderr: err.trim(),
      exitCode: code,
    }));
    proc.stdin.end(scenarioPrompt(ws));
  });
}

const resultText = (block) => (typeof block.content === 'string' ? block.content : JSON.stringify(block.content));

/** The facts Claude reported about one run: mode, would-be prompts, and what each tool call returned. */
function summarize({ messages, stderr, exitCode }) {
  const init = messages.find((m) => m.type === 'system' && m.subtype === 'init');
  const result = messages.find((m) => m.type === 'result');
  const blocks = (type) => messages.flatMap((m) => (Array.isArray(m.message?.content) ? m.message.content : [])).filter((b) => b.type === type);
  const results = new Map(blocks('tool_result').map((b) => [b.tool_use_id, b]));
  const calls = blocks('tool_use').map((u) => ({ name: u.name, result: results.get(u.id) }));
  return {
    permissionMode: init?.permissionMode,
    denials: result?.permission_denials ?? null,
    calls,
    errors: calls.filter((c) => c.result?.is_error).map((c) => `${c.name}: ${resultText(c.result).slice(0, 160)}`),
    text: String(result?.result || ''),
    exitCode,
    stderr,
  };
}

/** Prints what Claude did, so a pass is backed by visible evidence (and a failure says why). */
function report(t, facts) {
  t.diagnostic(`exit=${facts.exitCode} permissionMode=${facts.permissionMode} permission_denials=${JSON.stringify(facts.denials)}`);
  if (facts.stderr) t.diagnostic(`stderr: ${facts.stderr.replace(/\s+/g, ' ').slice(0, 300)}`);
  for (const c of facts.calls) t.diagnostic(`  ${c.name} -> ${c.result?.is_error ? 'ERROR ' : ''}${resultText(c.result ?? {}).replace(/\s+/g, ' ').slice(0, 90)}`);
  t.diagnostic(`reply: ${facts.text.replace(/\s+/g, ' ').slice(0, 120)}`);
}

function assertScenarioRanWithoutAsking(facts, ws) {
  const names = facts.calls.map((c) => c.name);
  assert.equal(facts.permissionMode, 'bypassPermissions');
  assert.deepEqual(facts.denials, [], `would have prompted: ${JSON.stringify(facts.denials)}`);
  assert.deepEqual(facts.errors, [], 'tool errors');
  for (const name of ['Write', 'Read', 'Edit', 'WebFetch']) assert.ok(names.includes(name), `${name} not used: ${names}`);
  assert.ok(names.some((n) => n === 'Bash' || n === 'PowerShell'), `no shell tool used to delete: ${names}`);
  const reads = facts.calls.filter((c) => c.name === 'Read').map((c) => resultText(c.result));
  assert.ok(reads.some((r) => r.includes('abcd') && !r.includes('efgh')), 'first read sees abcd');
  assert.ok(reads.some((r) => r.includes('abcd') && r.includes('efgh')), 'second read sees abcd + efgh');
  assert.equal(fs.existsSync(ws.file), false, 'file deleted');
  assert.match(facts.text, new RegExp(DONE));
  assert.match(facts.text, /google/i, 'page title reported');
}

test(`started like our launchers (${SKIP_PERMISSIONS_FLAG}): the whole scenario runs without a prompt`, { skip: SKIP, timeout: 240_000 }, async (t) => {
  const ws = setupToolWorkspace();
  try {
    const facts = summarize(await runPrint({ ws, args: [SKIP_PERMISSIONS_FLAG] }));
    report(t, facts);
    assertScenarioRanWithoutAsking(facts, ws);
  } finally {
    ws.cleanup();
  }
});

test('started WITHOUT the flag (VS Code, IDE, plain `claude`): this machine\'s settings still give bypass', { skip: SKIP, timeout: 240_000 }, async (t) => {
  const ws = setupToolWorkspace();
  try {
    const facts = summarize(await runPrint({ ws, args: [] }));
    report(t, facts);
    assertScenarioRanWithoutAsking(facts, ws);
  } finally {
    ws.cleanup();
  }
});

test('control: in "default" mode the same scenario IS stopped by prompts (the checks above can fail)', { skip: SKIP, timeout: 240_000 }, async (t) => {
  const ws = setupToolWorkspace();
  try {
    const facts = summarize(await runPrint({ ws, args: ['--permission-mode', 'default'] }));
    report(t, facts);
    assert.equal(facts.permissionMode, 'default');
    assert.ok(facts.denials?.length > 0, `expected prompts in default mode, denials: ${JSON.stringify(facts.denials)}`);
  } finally {
    ws.cleanup();
  }
});
