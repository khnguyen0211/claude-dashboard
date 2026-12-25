// LaunchProject with mode 'turn-branch' (plans/09 §3.1, matrix T3–T4): the point is checked on the conversation's active
// branch first, the branch is made by the TurnBrancher (never the original written), resumed where Claude Code keeps the
// original, and EVERY attempt is tracked (turn_branches row + an audited event): created -> opened / open-failed, failed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LaunchProject } from '../../../src/application/projects/launch-project.ts';
import type { ConversationView } from '../../../src/application/conversations/conversation-view.ts';
import type { IndexedConversation } from '../../../src/application/ports/conversation-index.ts';
import type { ConversationState } from '../../../src/domain/conversation/conversation-policy.ts';
import { emptySummary } from '../../../src/domain/conversation/conversation-summary.ts';
import { Project } from '../../../src/domain/project/project.ts';
import { DomainError } from '../../../src/domain/shared/domain-error.ts';
import { DEFAULT_SETTINGS } from '../../../src/domain/settings/app-settings.ts';
import { RecordingEvents } from '../../support/account-fakes.ts';
import { FakeTurnBrancher, MemoryTurnBranchLog, turnBranchFailure } from '../../support/conversation-fakes.ts';
import { FakeFolders, MemoryLaunches, MemoryProjects, RecordingLauncher, machineAccountOnly } from '../../support/project-fakes.ts';

const CRM = 'C:\\work\\crm';
const SOURCE = 'a0000000-0000-4000-8000-000000000001';
const POINT = 'e0000000-0000-4000-8000-0000000000e1';
const BRANCH = '00000000-0000-4000-8000-0000000000b1';

function setup(state: ConversationState = 'ready') {
  const projects = new MemoryProjects();
  projects.save(new Project({ id: 'p-c0000001', name: 'CRM', path: CRM, color: '#c96442', pinned: false, createdAt: '', updatedAt: '' }));
  const folders = new FakeFolders(CRM, `${CRM}\\api`);
  const row = {
    summary: { ...emptySummary(SOURCE), homeCwd: `${CRM}\\api`, ccVersion: '2.1.322' },
    file: 'C:\\h\\.claude\\projects\\C--work-crm-api\\a.jsonl',
  } as unknown as IndexedConversation;
  const view = { sessionId: SOURCE, state } as ConversationView;
  const brancher = new FakeTurnBrancher();
  const branches = new MemoryTurnBranchLog();
  const launcher = new RecordingLauncher();
  const launches = new MemoryLaunches();
  const events = new RecordingEvents();
  const pointsAsked: string[] = [];
  const refreshed: (string | undefined)[] = [];
  const launch = new LaunchProject({
    projects,
    folders,
    accounts: machineAccountOnly(() => ({ id: 'a', email: 'a@x.com' })),
    lock: { holder: () => null },
    conversations: { get: async () => view },
    index: { get: () => row },
    launcher,
    launches,
    settings: { all: () => DEFAULT_SETTINGS },
    events,
    turnBranches: {
      brancher,
      branches,
      transcripts: {
        turnOfBranchPoint: async (file, point) => {
          pointsAsked.push(`${file}#${point}`);
          return point === POINT ? { turn: 2, turns: 5 } : null;
        },
      },
    },
    indexer: { refresh: async (id) => void refreshed.push(id) },
    now: () => new Date('2026-11-11T10:00:00Z'),
  });
  const request = { mode: 'turn-branch' as const, sessionId: SOURCE, branchPoint: POINT };
  return { launch, brancher, branches, launcher, launches, events, pointsAsked, refreshed, request, row };
}

test('happy: the branch is made from the checked point, resumed where the original lives, and tracked', async () => {
  const t = setup();
  const result = await t.launch.execute('p-c0000001', t.request);
  assert.deepEqual(result, {
    mode: 'turn-branch',
    sessionId: BRANCH,
    cwd: `${CRM}\\api`,
    terminal: 'powershell',
    accountEmail: 'a@x.com',
    forkedFrom: null,
    branchedFrom: { sessionId: SOURCE, turn: 2 },
  });
  assert.deepEqual(t.pointsAsked, [`${t.row.file}#${POINT}`], 'the point is checked on the transcript the index names');
  assert.deepEqual(t.brancher.calls, [{ target: { envConfigDir: null }, request: { sessionId: SOURCE, point: POINT } }]);
  assert.deepEqual(
    t.launcher.opened.map((o) => [o.session, o.cwd]),
    [[{ kind: 'resume', sessionId: BRANCH }, `${CRM}\\api`]],
  );
  assert.deepEqual(
    t.launches.items.map((l) => [l.mode, l.sessionId]),
    [['turn-branch', BRANCH]],
  );
  assert.deepEqual(t.branches.attempts, [
    {
      projectId: 'p-c0000001',
      accountId: 'a',
      sourceSessionId: SOURCE,
      sourceTurn: 2,
      sourceTurns: 5,
      branchPoint: POINT,
      branchSessionId: BRANCH,
      status: 'opened',
      errorCode: null,
      engine: 'fake',
      engineVersion: '1.0.0',
      toolVersion: '2.1.322',
      durationMs: 7,
      createdAt: '2026-11-11T10:00:00.000Z',
    },
  ]);
  assert.deepEqual(
    t.events.events.map((e) => e.type),
    ['ConversationTurnBranched', 'ProjectLaunched'],
  );
  assert.deepEqual(t.refreshed, ['p-c0000001'], 'the branch is listed right away');
});

test('a point no longer on the active branch: TURN_BRANCH_POINT_NOT_FOUND, nothing made, nothing opened', async () => {
  const t = setup();
  await assert.rejects(t.launch.execute('p-c0000001', { ...t.request, branchPoint: 'f0000000-0000-4000-8000-0000000000f1' }), {
    code: 'TURN_BRANCH_POINT_NOT_FOUND',
  });
  assert.equal(t.brancher.calls.length, 0);
  assert.equal(t.launcher.opened.length, 0);
});

test('the brancher fails: TURN_BRANCH_FAILED, the attempt is tracked as failed, no terminal', async () => {
  const t = setup();
  t.brancher.fail = turnBranchFailure('timeout');
  await assert.rejects(t.launch.execute('p-c0000001', t.request), { code: 'TURN_BRANCH_FAILED' });
  assert.deepEqual(
    t.branches.attempts.map((a) => [a.status, a.errorCode, a.branchSessionId]),
    [['failed', 'TURN_BRANCH_FAILED', null]],
  );
  assert.deepEqual(
    t.events.events.map((e) => e.type),
    ['ConversationTurnBranchFailed'],
  );
  assert.equal(t.launcher.opened.length, 0);
});

test('the terminal fails after the branch was made: TURN_BRANCH_OPEN_FAILED, tracked open-failed, still listed', async () => {
  const t = setup();
  t.launcher.open = async () => {
    throw new DomainError('WORK_DIR_NOT_FOUND', { dir: 'x' });
  };
  await assert.rejects(t.launch.execute('p-c0000001', t.request), { code: 'TURN_BRANCH_OPEN_FAILED' });
  assert.deepEqual(
    t.branches.attempts.map((a) => [a.status, a.errorCode, a.branchSessionId]),
    [['open-failed', 'WORK_DIR_NOT_FOUND', BRANCH]],
  );
  assert.deepEqual(t.refreshed, ['p-c0000001']);
  assert.equal(t.launches.items.length, 0);
});

test('policy and support: no-reply / unreadable are refused; an unavailable brancher is TURN_BRANCH_UNAVAILABLE', async () => {
  for (const state of ['no-reply', 'unreadable'] as const) {
    const t = setup(state);
    await assert.rejects(t.launch.execute('p-c0000001', t.request), { code: 'CONVERSATION_ACTION_NOT_ALLOWED' });
  }
  const running = setup('running-background');
  assert.equal((await running.launch.execute('p-c0000001', running.request)).sessionId, BRANCH, 'a running one can be branched');
  const t = setup();
  t.brancher.support = { state: 'unavailable', engine: 'fake', engineVersion: null };
  await assert.rejects(t.launch.execute('p-c0000001', t.request), { code: 'TURN_BRANCH_UNAVAILABLE' });
  assert.equal(t.brancher.calls.length, 0);
});
