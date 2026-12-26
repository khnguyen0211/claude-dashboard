// ClaudeCliRunner against the fake `claude` (test/support): never a real Claude.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import type { ChildProcess } from 'node:child_process';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import path from 'node:path';
import { Readable, Writable } from 'node:stream';
import { Sandbox } from '../../support/sandbox.js';
import { DomainError } from '../../../src/domain/shared/domain-error.ts';
import { ClaudeCliRunner } from '../../../src/infrastructure/claude-code/claude-cli-runner.ts';
import { ClaudeLoginSessions } from '../../../src/infrastructure/claude-code/claude-login-sessions.ts';
import { readClaudeAgents } from '../../../src/infrastructure/claude-code/claude-agents-reader.ts';

const sandbox = new Sandbox();
const env = () => sandbox.env();
const LIVE = { envConfigDir: null };
after(() => sandbox.dispose());

test('print: runs through the .cmd shim with the account env, skip-permissions flag and empty args intact', async () => {
  sandbox.reset();
  const cli = new ClaudeCliRunner({ baseEnv: env });
  const vault = sandbox.vault('b').dir;
  const result = await cli.print({ envConfigDir: vault }, ['-p', 'Hi', '--tools', '', '--model', 'haiku'], { timeoutMs: 20_000 });
  assert.equal(result.result, 'Hello!');
  const [call] = sandbox.claudeCalls();
  assert.deepEqual(call?.args, [
    '-p',
    'Hi',
    '--tools',
    '',
    '--model',
    'haiku',
    '--dangerously-skip-permissions',
    '--output-format',
    'json',
  ]);
  assert.equal(call?.configDir, vault);
  assert.equal(path.resolve(call?.home ?? ''), path.resolve(sandbox.home), 'claude resolves ~ inside the sandbox');
});

test('B6: a character cut between two pieces of output arrives whole, at every place it can be cut', async () => {
  const text = JSON.stringify({ result: 'Dự án 🏮 của tôi' });
  const bytes = Buffer.from(text);
  const fake = (at: number) => {
    const child = new EventEmitter() as EventEmitter & Record<string, unknown>;
    const stream = () => new Readable({ read() {} });
    const [stdout, stderr] = [stream(), stream()];
    Object.assign(child, { stdout, stderr, stdin: new Writable({ write: (_c, _e, done) => done() }) });
    setImmediate(() => {
      for (const out of [stdout, stderr]) out.push(bytes.subarray(0, at));
      setImmediate(() => {
        for (const out of [stdout, stderr]) for (const piece of [bytes.subarray(at), null]) out.push(piece);
        setImmediate(() => child.emit('close', 0));
      });
    });
    return child as unknown as ChildProcess;
  };
  for (let at = 0; at <= bytes.length; at++) {
    const cli = new ClaudeCliRunner({ baseEnv: env });
    cli.spawn = () => fake(at);
    assert.deepEqual(await cli.run(LIVE, ['agents'], { timeoutMs: 5000 }), { code: 0, stdout: text, stderr: text }, `cut at byte ${at}`);
  }
});

test("print: Claude's error result and unparsable output are CLAUDE_FAILED with Claude's text", async () => {
  sandbox.reset();
  const cli = new ClaudeCliRunner({ baseEnv: () => ({ ...env(), FAKE_CLAUDE_FAIL: '1' }) });
  await assert.rejects(cli.print(LIVE, ['-p', 'Hi'], { timeoutMs: 20_000 }), {
    code: 'CLAUDE_FAILED',
    params: { detail: 'Invalid API key · Please run /login' },
  });
  const plain = new ClaudeCliRunner({ baseEnv: env });
  await assert.rejects(
    plain.print(LIVE, ['nonsense'], { timeoutMs: 20_000 }),
    (err) => DomainError.is(err, 'CLAUDE_FAILED') && /unsupported/.test(err.params.detail),
  );
});

test('the token gate refuses print, spawn and login before anything starts; read-only runs pass', async () => {
  sandbox.reset();
  const cli = new ClaudeCliRunner({
    baseEnv: env,
    beforeTokenUse: () => {
      throw new DomainError('SWITCH_IN_PROGRESS');
    },
  });
  await assert.rejects(cli.print(LIVE, ['-p', 'Hi'], { timeoutMs: 20_000 }), { code: 'SWITCH_IN_PROGRESS' });
  assert.throws(() => cli.spawn(LIVE, ['auth', 'login']), { code: 'SWITCH_IN_PROGRESS' });
  const logins = new ClaudeLoginSessions({ cli, protectVault: () => null, afterLogin: () => {} });
  assert.throws(
    () =>
      logins.start({
        id: 'b',
        isActive: false,
        draft: false,
        profile: null,
        vaultDir: sandbox.vault('b').dir,
        envConfigDir: sandbox.vault('b').dir,
      }),
    { code: 'SWITCH_IN_PROGRESS' },
  );
  await assert.rejects(logins.logout(LIVE), { code: 'SWITCH_IN_PROGRESS' });
  assert.deepEqual(sandbox.claudeCalls(), [], 'no claude was started');
  const { agents, error } = await readClaudeAgents(cli, sandbox.home);
  assert.deepEqual([agents, error], [[], null], 'agents --json may run during a switch (read-only)');
});

test('cmd.exe path: arguments cmd would interpret are refused (programmer error, never reaches a shell)', () => {
  const cli = new ClaudeCliRunner({ baseEnv: env });
  for (const arg of ['a&calc', 'x|y', '%PATH%', 'q"q', 'a^b', 'bang!'])
    assert.throws(() => cli.spawn(LIVE, [arg], { mayRefreshToken: false }), /not allowed through cmd\.exe/, arg);
});

test('no claude on PATH -> CLAUDE_NOT_FOUND; a hung run -> CLAUDE_TIMEOUT', async () => {
  const missing = new ClaudeCliRunner({ baseEnv: env, findExecutable: () => null });
  await assert.rejects(missing.print(LIVE, ['-p', 'Hi'], { timeoutMs: 1000 }), { code: 'CLAUDE_NOT_FOUND' });

  const slow = new ClaudeCliRunner({ baseEnv: () => ({ ...env(), FAKE_CLAUDE_DELAY_MS: '5000' }) });
  const started = Date.now();
  await assert.rejects(slow.print(LIVE, ['-p', 'Hi'], { timeoutMs: 300 }), { code: 'CLAUDE_TIMEOUT', params: { seconds: 0 } });
  assert.ok(Date.now() - started < 4000, 'did not wait for the process');
});

test('login: success marks the account, a vault protection failure is reported as failed', async () => {
  sandbox.reset();
  const cli = new ClaudeCliRunner({ baseEnv: () => ({ ...env(), FAKE_CLAUDE_LOGIN_AS: 'uuid-n|n@x.com' }) });
  const after: string[] = [];
  const account = {
    id: 'acc-1',
    isActive: false,
    draft: true,
    profile: null,
    vaultDir: sandbox.vault('acc-1').dir,
    envConfigDir: sandbox.vault('acc-1').dir,
  };
  const logins = new ClaudeLoginSessions({ cli, protectVault: () => null, afterLogin: (a) => after.push(a.id) });
  assert.equal(logins.start(account).status, 'waiting');
  await waitFor(() => logins.status('acc-1').status !== 'waiting');
  assert.deepEqual([logins.status('acc-1').status, after], ['success', ['acc-1']]);
  assert.equal(fs.existsSync(sandbox.vault('acc-1').credentialsFile), true);

  const broken = new ClaudeLoginSessions({
    cli,
    protectVault: () => ({
      verifyOrRestore: () => {
        throw new Error('restore failed: EPERM');
      },
    }),
    afterLogin: () => {},
  });
  broken.start(account);
  await waitFor(() => broken.status('acc-1').status !== 'waiting');
  assert.deepEqual(
    [broken.status('acc-1').status, broken.status('acc-1').error],
    ['failed', 'restore failed: EPERM'],
    'reported, not a crash',
  );
});

async function waitFor(fn: () => boolean, timeoutMs = 20_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!fn()) {
    if (Date.now() > deadline) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 50));
  }
}
