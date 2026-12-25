// Cache guard entry points (plans/07-cache-guard.md §3, rows 6, 8, 9): the real status line and hook scripts, fed the JSON
// Claude Code sends on stdin, with the state in a temporary folder (CACHE_GUARD_STATE_DIR), never the owner's ~/.claude.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const DIR = path.resolve(import.meta.dirname, '..', '..', '..', 'scripts', 'cache-guard');
const SID = '11111111-2222-3333-4444-555555555555';
const now = () => Math.floor(Date.now() / 1000);

function sandbox() {
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cache-guard-'));
  const env = {
    ...process.env,
    CACHE_GUARD_STATE_DIR: stateDir,
    CLAUDE_CONFIG_DIR: stateDir,
    CACHE_GUARD_OFF: '',
    CACHE_GUARD_MIN_TOKENS: '',
  };
  const run = (script: string, input: unknown, extraEnv: Record<string, string> = {}) => {
    const r = spawnSync(process.execPath, [path.join(DIR, script)], {
      input: typeof input === 'string' ? input : JSON.stringify(input),
      encoding: 'utf8',
      env: { ...env, ...extraEnv },
    });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout;
  };
  const statePath = path.join(stateDir, `${SID}.json`);
  const readState = () => JSON.parse(fs.readFileSync(statePath, 'utf8'));
  return { stateDir, run, statePath, readState, done: () => fs.rmSync(stateDir, { recursive: true, force: true }) };
}

const statusInput = (expiresAt: number, recache = 663_960) => ({
  session_id: SID,
  model: { display_name: 'Opus' },
  workspace: { current_dir: 'C:\\work\\sample-app' },
  prompt_cache: { warm: expiresAt > now(), caching_observed: true, ttl: '1h', expires_at: expiresAt, recache_tokens_if_cold: recache },
});
const prompt = (text: string) => ({ hook_event_name: 'UserPromptSubmit', session_id: SID, prompt: text });

test('row 8: the status line records the snapshot and prints the cache state; without prompt_cache it records nothing', () => {
  const s = sandbox();
  try {
    assert.match(s.run('cache-guard-statusline.mjs', { session_id: SID, model: { display_name: 'Opus' } }), /chưa có dữ liệu/);
    assert.equal(fs.existsSync(s.statePath), false);
    const out = s.run('cache-guard-statusline.mjs', statusInput(now() + 1800));
    assert.match(out, /Opus/);
    assert.match(out, /cache ấm · còn (29|30) phút · 664K/);
    assert.equal(s.readState().snapshot.recacheTokens, 663_960);
  } finally {
    s.done();
  }
});

test('row 8: right after a resume (no prompt_cache yet) the status line shows what the last run recorded', () => {
  const s = sandbox();
  try {
    s.run('cache-guard-statusline.mjs', statusInput(now() - 3 * 3600));
    assert.match(s.run('cache-guard-statusline.mjs', { session_id: SID }), /cache nguội · lượt tới ghi lại 664K/);
  } finally {
    s.done();
  }
});

test('rows 6 + 8: cold and big blocks; a status line refresh keeps the mark; the same prompt re-sent goes through once', () => {
  const s = sandbox();
  try {
    s.run('cache-guard-statusline.mjs', statusInput(now() - 3 * 3600));
    const blocked = JSON.parse(s.run('cache-guard-prompt-hook.mjs', prompt('continue')));
    assert.equal(blocked.decision, 'block');
    assert.match(blocked.reason, /Cache đã nguội: nghỉ 4 giờ/);

    s.run('cache-guard-statusline.mjs', statusInput(now() - 3 * 3600)); // refresh while the owner reads the warning
    assert.ok(s.readState().lastBlock, 'the pending confirmation survives a refresh');

    assert.equal(s.run('cache-guard-prompt-hook.mjs', prompt('continue')), '', 're-sent: allowed (no output)');
    assert.equal(s.readState().lastBlock, null, 'confirmation used up');
    assert.equal(JSON.parse(s.run('cache-guard-prompt-hook.mjs', prompt('continue'))).decision, 'block', 'next time asks again');
  } finally {
    s.done();
  }
});

test('row 9: warm cache, unknown session, broken stdin or CACHE_GUARD_OFF=1: no output, exit 0 (fails open)', () => {
  const s = sandbox();
  try {
    s.run('cache-guard-statusline.mjs', statusInput(now() + 600));
    assert.equal(s.run('cache-guard-prompt-hook.mjs', prompt('continue')), '');
    assert.equal(s.run('cache-guard-prompt-hook.mjs', { ...prompt('continue'), session_id: 'other' }), '');
    assert.equal(s.run('cache-guard-prompt-hook.mjs', '{not json'), '');
    s.run('cache-guard-statusline.mjs', statusInput(now() - 3600));
    assert.equal(s.run('cache-guard-prompt-hook.mjs', prompt('continue'), { CACHE_GUARD_OFF: '1' }), '');
    assert.equal(s.run('cache-guard-prompt-hook.mjs', { ...prompt('x'), session_id: '../../evil' }), '', 'odd ids never become paths');
  } finally {
    s.done();
  }
});

test('row 9: the status line survives garbage on stdin', () => {
  const s = sandbox();
  try {
    assert.match(s.run('cache-guard-statusline.mjs', 'garbage'), /chưa có dữ liệu/);
  } finally {
    s.done();
  }
});
