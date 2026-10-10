import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { StartUsageWindow } from '../../../src/application/accounts/start-usage-window.ts';
import type { ClaudeCli } from '../../../src/application/ports/claude-cli.ts';
import { DomainError } from '../../../src/domain/shared/domain-error.ts';
import { JsonActivationRepository } from '../../../src/infrastructure/persistence/json-activation-repository.ts';
import { twoAccounts } from '../../support/account-fakes.ts';

const at = new Date('2026-10-10T03:00:00Z');

function useCase(start: Pick<ClaudeCli, 'startUsageWindow'>['startUsageWindow']) {
  const t = twoAccounts();
  return {
    ...t,
    useCase: new StartUsageWindow({
      reader: t.reader,
      cli: { startUsageWindow: start },
      activations: t.activations,
      events: t.events,
      now: () => at,
    }),
  };
}

test('records the activation (time from the clock, model and reply from Claude), runs in the vault', async () => {
  const targets: unknown[] = [];
  const t = useCase(async (target) => {
    targets.push(target.envConfigDir);
    return { model: 'claude-haiku', reply: 'Hello!' };
  });
  const result = await t.useCase.execute('b');
  assert.deepEqual(result, { at: at.toISOString(), model: 'claude-haiku', reply: 'Hello!' });
  assert.deepEqual(t.activations.get('b'), result);
  assert.deepEqual(targets, ['/home/.claude-b']);
  assert.deepEqual(t.events.events, [{ type: 'UsageWindowStarted', accountId: 'b', succeeded: true }]);
});

test('only for a ready account: not the active one, not a disconnected one', async () => {
  const t = useCase(async () => ({ model: 'm', reply: 'r' }));
  await assert.rejects(t.useCase.execute('a'), { code: 'ACCOUNT_NOT_CONNECTED' });
  t.configs.logOut('/home/.claude-b');
  await assert.rejects(t.useCase.execute('b'), { code: 'ACCOUNT_NOT_CONNECTED' });
  await assert.rejects(t.useCase.execute('zzz'), { code: 'ACCOUNT_NOT_FOUND' });
});

test('one run per account at a time', async () => {
  let release: () => void = () => {};
  const t = useCase(() => new Promise((resolve) => (release = () => resolve({ model: 'm', reply: 'r' }))));
  const first = t.useCase.execute('b');
  await assert.rejects(t.useCase.execute('b'), { code: 'ACTIVATION_RUNNING' });
  release();
  await first;
  const second = t.useCase.execute('b'); // free again once the first run ended
  release();
  assert.equal((await second).reply, 'r');
});

test('a failure records nothing, frees the account, and still says the window may have started', async () => {
  let fail = true;
  const t = useCase(async () => {
    if (fail) throw new DomainError('CLAUDE_FAILED', { detail: 'limit reached' });
    return { model: 'm', reply: 'r' };
  });
  await assert.rejects(t.useCase.execute('b'), { code: 'CLAUDE_FAILED' });
  assert.equal(t.activations.get('b'), null);
  assert.deepEqual(t.events.events, [{ type: 'UsageWindowStarted', accountId: 'b', succeeded: false }]);
  fail = false;
  assert.equal((await t.useCase.execute('b')).reply, 'r');
});

test('JsonActivationRepository: atomic file, forget, a broken file reads as empty', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-act-'));
  try {
    const file = path.join(dir, 'session-activations.json');
    const repo = new JsonActivationRepository(file);
    assert.equal(repo.get('a'), null);
    repo.record('a', { at: 'x', model: 'm', reply: 'r' });
    repo.record('b', { at: 'y', model: 'm', reply: 'r' });
    repo.forget('a');
    repo.forget('missing');
    assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { b: { at: 'y', model: 'm', reply: 'r' } });
    fs.writeFileSync(file, '{broken');
    assert.equal(repo.get('b'), null);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
