import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { StartUsageWindow } from '../../../src/application/accounts/start-usage-window.ts';
import type { Activation, ActivationRepository } from '../../../src/application/ports/activation-repository.ts';
import type { ClaudeCli } from '../../../src/application/ports/claude-cli.ts';
import { DomainError } from '../../../src/domain/shared/domain-error.ts';
import { JsonActivationRepository } from '../../../src/infrastructure/persistence/json-activation-repository.ts';

class MemoryActivations implements ActivationRepository {
  readonly records = new Map<string, Activation>();
  get(id: string) {
    return this.records.get(id) ?? null;
  }
  record(id: string, a: Activation) {
    this.records.set(id, a);
  }
  forget(id: string) {
    this.records.delete(id);
  }
}

function fakeCli(start: ClaudeCli['startUsageWindow']): ClaudeCli {
  return { startUsageWindow: start, readUsageText: async () => '', logout: async () => '' };
}

const account = { id: 'b', envConfigDir: 'C:\\vault-b' };
const at = new Date('2026-10-10T03:00:00Z');

test('records the activation (time from the clock, model and reply from Claude)', async () => {
  const activations = new MemoryActivations();
  const targets: unknown[] = [];
  const useCase = new StartUsageWindow({
    cli: fakeCli(async (target) => {
      targets.push(target);
      return { model: 'claude-haiku', reply: 'Hello!' };
    }),
    activations,
    now: () => at,
  });
  const result = await useCase.execute(account);
  assert.deepEqual(result, { at: at.toISOString(), model: 'claude-haiku', reply: 'Hello!' });
  assert.deepEqual(activations.get('b'), result);
  assert.deepEqual(targets, [account], 'runs as the account (its vault)');
});

test('one run per account at a time (other accounts are not blocked)', async () => {
  let releaseB: () => void = () => {};
  const useCase = new StartUsageWindow({
    cli: fakeCli(async (target) => {
      // Account b's run hangs until released; any other account answers at once
      if (target.envConfigDir === account.envConfigDir) await new Promise<void>((r) => (releaseB = r));
      return { model: 'm', reply: 'r' };
    }),
    activations: new MemoryActivations(),
    now: () => at,
  });
  const first = useCase.execute(account);
  await assert.rejects(useCase.execute(account), { code: 'ACTIVATION_RUNNING' });
  assert.equal((await useCase.execute({ id: 'c', envConfigDir: null })).reply, 'r');
  releaseB();
  await first;
});

test('a failure records nothing and does not leave the account "running"', async () => {
  const activations = new MemoryActivations();
  let fail = true;
  const useCase = new StartUsageWindow({
    cli: fakeCli(async () => {
      if (fail) throw new DomainError('CLAUDE_FAILED', { detail: 'limit reached' });
      return { model: 'm', reply: 'r' };
    }),
    activations,
    now: () => at,
  });
  await assert.rejects(useCase.execute(account), { code: 'CLAUDE_FAILED' });
  assert.equal(activations.get('b'), null);
  fail = false;
  assert.equal((await useCase.execute(account)).reply, 'r');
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
