// Cache guard and accounts (plans/16-parallel-accounts.md §4, row 16): a conversation continued with ANOTHER account finds
// no cache there, however recent its last response, so the guard counts it as cold. The real scripts run on a temp folder
// with two signed-in configs, like a switch or two terminals side by side.
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DIR = path.resolve(import.meta.dirname, '..', '..', '..', 'scripts', 'cache-guard');
const SID = '11111111-2222-3333-4444-555555555555';
const now = () => Math.floor(Date.now() / 1000);
const status = (expiresAt: number, recache = 379_000) => ({
  session_id: SID,
  prompt_cache: { caching_observed: true, ttl: '1h', expires_at: expiresAt, recache_tokens_if_cold: recache },
});
const prompt = (text = 'continue') => ({ session_id: SID, prompt: text });

function sandbox(t: TestContext) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'cache-guard-account-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const signIn = (config: string, oauthAccount: Record<string, string> | null) => {
    fs.mkdirSync(path.join(root, config), { recursive: true });
    fs.writeFileSync(path.join(root, config, '.claude.json'), JSON.stringify(oauthAccount ? { oauthAccount } : {}));
  };
  signIn('a', { accountUuid: 'u-a', organizationUuid: 'org-a' });
  signIn('b', { accountUuid: 'u-b', organizationUuid: 'org-b' });
  const run = (config: string, script: string, input: unknown, pid = '') => {
    const env = {
      ...process.env,
      CLAUDE_PID: pid,
      CLAUDE_CONFIG_DIR: path.join(root, config),
      CACHE_GUARD_STATE_DIR: path.join(root, 'state'),
    };
    const r = spawnSync(process.execPath, [path.join(DIR, script)], {
      input: JSON.stringify(input),
      encoding: 'utf8',
      env: { ...env, CACHE_GUARD_OFF: '', CACHE_GUARD_MIN_TOKENS: '' },
    });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
  };
  return {
    signIn,
    line: (config: string, input: unknown) => run(config, 'cache-guard-statusline.mjs', input),
    send: (config: string, text?: string, sid = SID) => run(config, 'cache-guard-prompt-hook.mjs', { ...prompt(text), session_id: sid }),
    start: (config: string, pid: string, input: unknown) => run(config, 'cache-guard-session-start.mjs', input, pid),
    stateText: () => fs.readFileSync(path.join(root, 'state', `${SID}.json`), 'utf8'),
  };
}

test('warm on account A, continued on account B: blocked, says why; the same prompt re-sent goes through', (t) => {
  const s = sandbox(t);
  s.line('a', status(now() + 3000));
  assert.equal(s.send('a'), '', 'same account, still warm: through');
  const blocked = JSON.parse(s.send('b'));
  assert.equal(blocked.decision, 'block');
  assert.match(blocked.reason, /another account/);
  assert.match(blocked.reason, /~379K tokens/);
  assert.equal(s.send('b'), '', 're-sent: confirmed');
});

test('the status line right after the switch (no response yet) says cold and why', (t) => {
  const s = sandbox(t);
  s.line('a', status(now() + 3000));
  assert.match(s.line('b', { session_id: SID }), /cache cold · other account · next turn rewrites 379K/);
});

test('signed in to another account inside the same session: the old response stays the old account’s', (t) => {
  const s = sandbox(t);
  const expiresAt = now() + 3000;
  s.line('a', status(expiresAt));
  s.signIn('a', { accountUuid: 'u-c', organizationUuid: 'org-c' });
  s.line('a', status(expiresAt)); // the line refreshes every minute with the same figures
  assert.equal(JSON.parse(s.send('a')).decision, 'block');
});

test('a response on the new account makes it that account’s cache, also with a shorter lifetime; going back is cold again', (t) => {
  const s = sandbox(t);
  s.line('a', status(now() + 3000));
  s.line('b', status(now() + 300)); // 5-minute cache: expires EARLIER than the one of account A
  assert.equal(s.send('b'), '');
  assert.equal(JSON.parse(s.send('a')).decision, 'block');
});

test('a small conversation goes through; an unknown account is judged by time only, as before', (t) => {
  const s = sandbox(t);
  s.line('a', status(now() + 3000, 40_000));
  assert.equal(s.send('b'), '');
  s.signIn('nobody', null);
  s.line('nobody', status(now() + 3100));
  assert.equal(s.send('b'), '', 'recorded without an account');
  s.line('a', status(now() + 3200));
  assert.equal(s.send('nobody'), '', 'signed-in account unknown');
});

test('what is stored is a hash, never the account id', (t) => {
  const s = sandbox(t);
  s.line('a', status(now() + 3000));
  assert.doesNotMatch(s.stateText(), /org-a|u-a/);
  assert.match(s.stateText(), /"account":"[0-9a-f]{16}"/);
});

// What Claude Code 2.1.358 sent when a conversation of account A was resumed on B and the owner chose "Copy to … and
// continue" (recorded 25/12/2026, ids replaced): the original's id first, then a new one from the same process.
const COPY = '99999999-2222-3333-4444-555555555555';
const atStart = (session_id: string, source: string, context_tokens = 412_000) => ({
  session_id,
  hook_event_name: 'SessionStart',
  source,
  seconds_since_last_response: 3,
  context_tokens,
  prompt_cache_likely_expired: false,
});

test('the copy Claude Code makes for another account is blocked like the original, with the size it reports', (t) => {
  const s = sandbox(t);
  s.line('a', status(now() + 3000));
  assert.equal(s.start('b', '4100', atStart(SID, 'resume')), '', 'nothing goes into the context of Claude');
  s.start('b', '4100', atStart(COPY, 'fork'));
  const blocked = JSON.parse(s.send('b', 'continue', COPY));
  assert.equal(blocked.decision, 'block');
  assert.match(blocked.reason, /another account/);
  assert.match(blocked.reason, /~412K tokens/);
  assert.equal(s.send('b', 'continue', COPY), '', 're-sent: confirmed');
});

test('a copy on the same account stays warm; a copy of another process, or of a conversation never measured, is not guessed', (t) => {
  const s = sandbox(t);
  s.line('a', status(now() + 3000));
  s.start('a', '4100', atStart(SID, 'resume'));
  s.start('a', '4100', atStart(COPY, 'fork')); // /branch
  assert.equal(s.send('a', 'go on', COPY), '');

  const other = '88888888-2222-3333-4444-555555555555';
  s.start('b', '4200', atStart(other, 'fork'));
  assert.equal(s.send('b', 'go on', other), '');
  s.start('b', '', atStart(other, 'fork')); // no process id
  assert.equal(s.send('b', 'go on', other), '');
});

test('a new conversation in the same process (/clear) starts without the old one’s state', (t) => {
  const s = sandbox(t);
  s.line('a', status(now() - 3600));
  s.start('a', '4100', atStart(SID, 'resume'));
  s.start('a', '4100', { session_id: COPY, source: 'clear' });
  assert.equal(s.send('a', 'go on', COPY), '');
});
