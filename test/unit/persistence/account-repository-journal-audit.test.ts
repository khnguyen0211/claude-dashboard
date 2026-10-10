// File adapters of Phase 4 on a temp folder: accounts.json, the operation journal, the audit log.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { OperationRecord, SwitchRecord } from '../../../src/application/ports/operation-journal.ts';
import { Account } from '../../../src/domain/account/account.ts';
import { ClaudeConfigLayout } from '../../../src/infrastructure/claude-code/claude-config-layout.ts';
import { JsonAccountRepository } from '../../../src/infrastructure/persistence/json-account-repository.ts';
import { JsonOperationJournal } from '../../../src/infrastructure/persistence/json-operation-journal.ts';
import { JsonlAuditLog } from '../../../src/infrastructure/persistence/jsonl-audit-log.ts';

function tempDir(t: { after: (fn: () => void) => void }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-persist-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

const readJson = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));

test('JsonAccountRepository: default slot, "~/" paths on disk, drafts and profiles round-trip', (t) => {
  const home = tempDir(t);
  const file = path.join(home, 'data', 'accounts.json');
  const layout = new ClaudeConfigLayout(home);
  const repo = new JsonAccountRepository(file, () => layout);

  assert.deepEqual(
    repo.findAll().map((a) => [a.id, a.vaultDir, a.draft]),
    [['a', path.join(home, '.claude-a'), false]],
    'a fresh install starts with one empty slot',
  );
  const profile = {
    accountUuid: 'u-b',
    email: 'b@x.com',
    displayName: null,
    organizationName: null,
    subscriptionType: 'max',
    rateLimitTier: null,
  };
  repo.save(new Account({ id: 'b', vaultDir: path.join(home, '.claude-b'), profile }));
  repo.save(new Account({ id: 'acc-1', vaultDir: path.join(home, '.claude-acc-1'), draft: true }));
  repo.save(new Account({ id: 'x', vaultDir: path.join(os.tmpdir(), 'elsewhere') }));
  assert.deepEqual(readJson(file), [
    { id: 'a', configDir: '~/.claude-a' },
    { id: 'b', configDir: '~/.claude-b', profile },
    { id: 'acc-1', configDir: '~/.claude-acc-1', draft: true },
    { id: 'x', configDir: path.join(os.tmpdir(), 'elsewhere') },
  ]);

  const other = new JsonAccountRepository(file, () => layout); // e.g. the CLI process
  assert.deepEqual(other.findById('b')?.profile, profile);
  other.remove('x');
  assert.equal(repo.findById('x'), null, 'a change by another process is seen (mtime)');
  assert.equal(repo.findById('acc-1')?.draft, true);
});

test('JsonAccountRepository: a broken or malformed accounts.json is an error, never "no accounts"', (t) => {
  const dir = tempDir(t);
  const file = path.join(dir, 'accounts.json');
  const repo = new JsonAccountRepository(file, () => new ClaudeConfigLayout(dir));
  for (const content of ['{broken', JSON.stringify({ id: 'a' }), JSON.stringify([{ id: '../evil', configDir: null }])]) {
    fs.writeFileSync(file, content);
    assert.throws(() => repo.findAll(), { code: 'APP_DATA_FILE_INVALID' });
    assert.equal(fs.readFileSync(file, 'utf8'), content, 'left untouched');
  }
});

const record = (id: string, startedAt: string): Omit<SwitchRecord, 'steps'> => ({
  type: 'switch',
  id,
  startedAt,
  from: { accountId: 'a', vaultDir: '/h/.claude-a', fingerprint: 'fa' },
  to: { accountId: 'b', vaultDir: '/h/.claude-b', fingerprint: 'fb' },
});

test('JsonOperationJournal: begin / step / complete, oldest first, survives a new instance', (t) => {
  const dir = path.join(tempDir(t), 'operations');
  const journal = new JsonOperationJournal(dir);
  assert.deepEqual(journal.pending(), [], 'no folder yet');
  journal.begin(record('op-2', '2026-10-10T02:00:00Z'));
  journal.begin(record('op-1', '2026-10-10T01:00:00Z'));
  journal.step('op-2', 'snapshot');
  journal.step('op-2', 'park');
  journal.step('missing', 'park');

  const reopened = new JsonOperationJournal(dir); // after a crash
  assert.deepEqual(
    reopened.pending().map((r) => [r.id, r.steps]),
    [
      ['op-1', []],
      ['op-2', ['snapshot', 'park']],
    ],
  );
  reopened.complete('op-1');
  reopened.complete('op-1');
  assert.deepEqual(
    journal.pending().map((r) => r.id),
    ['op-2'],
  );
});

test('JsonOperationJournal: any operation type is kept; unreadable entries skipped; ids cannot escape', (t) => {
  const dir = tempDir(t);
  const journal = new JsonOperationJournal(dir);
  fs.writeFileSync(path.join(dir, 'broken.json'), '{');
  fs.writeFileSync(path.join(dir, 'no-steps.json'), JSON.stringify({ type: 'switch', id: 'no-steps' }));
  journal.begin(record('ok', '2026-10-10T00:00:00Z'));
  journal.begin<OperationRecord & { harness: string }>({
    type: 'harness-apply',
    id: 'h-1',
    startedAt: '2026-10-10T01:00:00Z',
    harness: 'x',
  });
  assert.deepEqual(
    journal.pending().map((r) => [r.type, r.id]),
    [
      ['switch', 'ok'],
      ['harness-apply', 'h-1'],
    ],
  );
  assert.throws(() => journal.begin(record('../x', 'now')), /invalid operation id/);
});

test('JsonlAuditLog: one line per event with time and pid; a write failure never throws', (t) => {
  const dir = tempDir(t);
  const file = path.join(dir, 'data', 'audit.jsonl');
  const log = new JsonlAuditLog(file, () => new Date('2026-10-10T00:00:00Z'));
  log.record({ type: 'AccountSwitched', from: 'a', to: 'b', stoppedSessions: 2 });
  log.record({ type: 'AccountRemoved', accountId: 'b', deletedVault: false });
  const lines = fs
    .readFileSync(file, 'utf8')
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l));
  assert.deepEqual(lines[0], {
    at: '2026-10-10T00:00:00.000Z',
    pid: process.pid,
    type: 'AccountSwitched',
    from: 'a',
    to: 'b',
    stoppedSessions: 2,
  });
  assert.equal(lines[1].type, 'AccountRemoved');

  const blocked = path.join(dir, 'a-file');
  fs.writeFileSync(blocked, '');
  const warn = t.mock.method(console, 'warn', () => {});
  new JsonlAuditLog(path.join(blocked, 'audit.jsonl')).record({ type: 'AccountConnected', accountId: 'c' });
  assert.equal(warn.mock.callCount(), 1);
});
