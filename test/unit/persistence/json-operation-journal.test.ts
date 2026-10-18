// The operation journal of multi-file sagas (a file per operation, so recovery works even if app.db cannot open).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { OperationRecord, SwitchRecord } from '../../../src/application/ports/operation-journal.ts';
import { JsonOperationJournal } from '../../../src/infrastructure/persistence/json-operation-journal.ts';

function tempDir(t: { after: (fn: () => void) => void }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-persist-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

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
