// A copy of a conversation starts with the cache state of its original (plans/16 §4, row 17), in the add-on's own format:
// written by the real status line script, copied by the dashboard, read by the real prompt hook.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CacheGuardFiles } from '../../../src/infrastructure/cache-guard/cache-guard-files.ts';

const DIR = path.resolve(import.meta.dirname, '..', '..', '..', 'scripts', 'cache-guard');
const ORIGINAL = '11111111-2222-3333-4444-555555555555';
const COPY = '99999999-2222-3333-4444-555555555555';

test('the copy opened with another account is blocked like the original would be; with the same account it goes through', (t) => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cache-guard-files-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const live = path.join(home, '.claude');
  const stateDir = path.join(live, 'hooks', 'cache-guard', 'state');
  fs.mkdirSync(stateDir, { recursive: true });
  const run = (config: string, script: string, input: unknown) => {
    fs.mkdirSync(path.join(home, config), { recursive: true });
    fs.writeFileSync(path.join(home, config, '.claude.json'), JSON.stringify({ oauthAccount: { organizationUuid: `org-${config}` } }));
    const env = {
      ...process.env,
      CLAUDE_CONFIG_DIR: path.join(home, config),
      CACHE_GUARD_STATE_DIR: stateDir,
      CACHE_GUARD_OFF: '',
      CACHE_GUARD_MIN_TOKENS: '',
    };
    return spawnSync(process.execPath, [path.join(DIR, script)], { input: JSON.stringify(input), encoding: 'utf8', env }).stdout;
  };
  const expires_at = Math.floor(Date.now() / 1000) + 3000;
  run('a', 'cache-guard-statusline.mjs', {
    session_id: ORIGINAL,
    prompt_cache: { ttl: '1h', expires_at, recache_tokens_if_cold: 250_000 },
  });

  new CacheGuardFiles(() => live).copyState(ORIGINAL, COPY);
  assert.equal(run('a', 'cache-guard-prompt-hook.mjs', { session_id: COPY, prompt: 'go on' }), '');
  assert.equal(JSON.parse(run('b', 'cache-guard-prompt-hook.mjs', { session_id: COPY, prompt: 'go on' })).decision, 'block');
});

test('add-on not installed, original unknown, odd ids: nothing happens, nothing is thrown', () => {
  const nowhere = path.join(os.tmpdir(), 'cache-guard-not-installed');
  const files = new CacheGuardFiles(() => nowhere);
  files.copyState(ORIGINAL, COPY);
  files.copyState('../../evil', COPY);
  assert.equal(fs.existsSync(nowhere), false);
});
