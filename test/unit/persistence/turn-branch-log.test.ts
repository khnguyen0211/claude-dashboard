// SqliteTurnBranchLog (plans/09 §4.4a, matrix T7): every attempt is one row of `turn_branches` with its facts; `finish`
// records how its terminal went; `originsOf` answers "branched from what, after which turn" for the branches only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { TurnBranchAttempt } from '../../../src/application/ports/turn-branch-log.ts';
import { MIGRATIONS } from '../../../src/infrastructure/persistence/sqlite/migrations.ts';
import { SqliteDatabase } from '../../../src/infrastructure/persistence/sqlite/sqlite-database.ts';
import { SqliteTurnBranchLog } from '../../../src/infrastructure/persistence/sqlite/sqlite-turn-branch-log.ts';

function openDb(t: { after: (fn: () => void) => void }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-turn-branches-'));
  const db = SqliteDatabase.open(path.join(dir, 'app.db'), MIGRATIONS);
  t.after(() => {
    db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return db;
}

const ATTEMPT: TurnBranchAttempt = {
  projectId: null,
  accountId: null,
  sourceSessionId: 'src-1',
  sourceTurn: 2,
  sourceTurns: 5,
  branchPoint: 'point-2',
  branchSessionId: 'branch-1',
  status: 'created',
  errorCode: null,
  engine: 'agent-sdk',
  engineVersion: '0.3.321',
  toolVersion: '2.1.322',
  durationMs: 255,
  createdAt: '2026-11-11T10:00:00.000Z',
};

test('an attempt is one row with its facts; finish records the terminal; a failed one has no branch', (t) => {
  const db = openDb(t);
  const log = new SqliteTurnBranchLog(db);
  const id = log.record(ATTEMPT);
  log.finish(id, 'open-failed', 'WORK_DIR_NOT_FOUND');
  log.record({ ...ATTEMPT, branchSessionId: null, status: 'failed', errorCode: 'TURN_BRANCH_FAILED', durationMs: null });
  const rows = db.all<Record<string, unknown>>('SELECT * FROM turn_branches ORDER BY id');
  assert.deepEqual(rows[0], {
    id,
    project_id: null,
    account_id: null,
    source_session_id: 'src-1',
    source_turn: 2,
    source_turns: 5,
    branch_point: 'point-2',
    branch_session_id: 'branch-1',
    status: 'open-failed',
    error_code: 'WORK_DIR_NOT_FOUND',
    engine: 'agent-sdk',
    engine_version: '0.3.321',
    tool_version: '2.1.322',
    duration_ms: 255,
    created_at: '2026-11-11T10:00:00.000Z',
  });
  assert.deepEqual([rows[1]?.status, rows[1]?.branch_session_id, rows[1]?.error_code], ['failed', null, 'TURN_BRANCH_FAILED']);
});

test('originsOf: only the branches asked for, with where they came from', (t) => {
  const log = new SqliteTurnBranchLog(openDb(t));
  log.finish(log.record(ATTEMPT), 'opened');
  log.record({ ...ATTEMPT, sourceSessionId: 'src-2', branchSessionId: 'branch-2', sourceTurn: 0 });
  assert.deepEqual(
    log.originsOf(['branch-2', 'src-1', 'nothing']),
    new Map([['branch-2', { sourceSessionId: 'src-2', sourceTurn: 0, createdAt: ATTEMPT.createdAt }]]),
  );
  assert.deepEqual(log.originsOf([]), new Map());
});
