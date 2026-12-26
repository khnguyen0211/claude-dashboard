// Project use cases over in-memory ports (plan 04 T1.9, T1.10): add / update / remove a shortcut, the list
// and its real facts, suggestions, running sessions (deepest project), and opening Claude Code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AddProject } from '../../../src/application/projects/add-project.ts';
import { LaunchProject } from '../../../src/application/projects/launch-project.ts';
import { ProjectQueries } from '../../../src/application/projects/project-queries.ts';
import { RemoveProject } from '../../../src/application/projects/remove-project.ts';
import { UpdateProject } from '../../../src/application/projects/update-project.ts';
import type { ClaudeSession } from '../../../src/application/ports/claude-session-manager.ts';
import { DomainError } from '../../../src/domain/shared/domain-error.ts';
import { MemoryAccounts, RecordingEvents, account } from '../../support/account-fakes.ts';
import { FakeTurnBrancher, MemoryTurnBranchLog } from '../../support/conversation-fakes.ts';
import { FakeFolders, MemoryLaunches, MemoryProjects, RecordingLauncher, machineAccountOnly } from '../../support/project-fakes.ts';
import { DEFAULT_SETTINGS } from '../../../src/domain/settings/app-settings.ts';

const UUID = '11111111-2222-4333-8444-555555555555';
const at = (s: string) => () => new Date(`2026-10-19T${s}:00.000Z`);
const running = (pid: number, cwd: string | null) => ({ pid, cwd }) as unknown as ClaudeSession;

function setup() {
  const projects = new MemoryProjects();
  const folders = new FakeFolders('C:\\work\\crm', 'C:\\work\\crm\\apps\\web', 'C:\\work\\landing', 'C:\\work\\other');
  const launches = new MemoryLaunches();
  const events = new RecordingEvents();
  const accounts = new MemoryAccounts([account('a', 'u-a')]);
  const sessions: ClaudeSession[] = [];
  const launcher = new RecordingLauncher();
  let owner = { id: 'a', email: 'a@x.com' as string | null };
  let lockHolder: { pid: number; purpose: string } | null = null;
  let n = 0;
  const add = new AddProject({ projects, folders, events, newId: () => `p-0000000${++n}`, now: at('01:00') });
  return {
    projects,
    folders,
    launches,
    events,
    launcher,
    sessions,
    add,
    update: new UpdateProject({ projects, folders, events, now: at('02:00') }),
    remove: new RemoveProject({ projects, folders, events }),
    queries: new ProjectQueries({ projects, folders, launches, accounts, sessions: { list: async () => ({ sessions, unread: [] }) } }),
    launch: new LaunchProject({
      projects,
      folders,
      launches,
      events,
      launcher,
      accounts: machineAccountOnly(() => owner), // other accounts: test/unit/application/launch-account.test.ts
      lock: { holder: () => lockHolder },
      // Resuming / copying a chosen conversation: test/unit/application/conversations.test.ts
      conversations: { get: () => Promise.reject(new DomainError('CONVERSATION_NOT_FOUND')) },
      index: { get: () => null },
      settings: { all: () => DEFAULT_SETTINGS },
      // Turn branches: test/unit/application/launch-turn-branch.test.ts
      turnBranches: {
        brancher: new FakeTurnBrancher(),
        transcripts: { turnOfBranchPoint: async () => null },
        branches: new MemoryTurnBranchLog(),
      },
      indexer: { refresh: async () => undefined },
      newSessionId: () => UUID,
      now: at('03:00'),
    }),
    setOwner: (o: typeof owner) => (owner = o),
    setLock: (h: typeof lockHolder) => (lockHolder = h),
  };
}

test('add: default name from the folder, rotating colour, one shortcut per folder, unusable folders refused', () => {
  const t = setup();
  const id = t.add.execute({ path: 'C:\\work\\crm' });
  assert.deepEqual(
    [t.projects.findById(id)?.name, t.projects.findById(id)?.color, t.projects.findById(id)?.pinned],
    ['crm', '#c96442', false],
  );
  const web = t.add.execute({ path: 'C:\\work\\crm\\apps\\web\\', name: '  CRM ·  web ', color: '#3D6FD1', pinned: true });
  assert.deepEqual(
    [t.projects.findById(web)?.name, t.projects.findById(web)?.path, t.projects.findById(web)?.color],
    ['CRM · web', 'C:\\work\\crm\\apps\\web', '#3d6fd1'],
  );
  assert.throws(() => t.add.execute({ path: 'c:/WORK/crm' }), { code: 'PROJECT_ALREADY_ADDED', params: { name: 'crm' } });
  assert.throws(() => t.add.execute({ path: 'C:\\Users\\me' }), { code: 'PROJECT_DIR_IS_HOME' });
  assert.throws(() => t.add.execute({ path: 'C:\\nope' }), { code: 'PROJECT_DIR_NOT_FOUND' });
  assert.throws(() => t.add.execute({ path: 'C:\\work\\landing', name: 'x'.repeat(61) }), { code: 'PROJECT_NAME_INVALID' });
  assert.throws(() => t.add.execute({ path: 'C:\\work\\landing', color: 'red' }), { code: 'PROJECT_COLOR_INVALID' });
  assert.deepEqual(
    t.events.events.map((e) => e.type),
    ['ProjectAdded', 'ProjectAdded'],
  );
});

test("update: rename / pin / colour; a moved folder can be fixed; another project's folder is refused", () => {
  const t = setup();
  const crm = t.add.execute({ path: 'C:\\work\\crm' });
  const landing = t.add.execute({ path: 'C:\\work\\landing' });
  t.update.execute(crm, { name: 'CRM', pinned: true });
  assert.deepEqual(
    [t.projects.findById(crm)?.name, t.projects.findById(crm)?.pinned, t.projects.findById(crm)?.updatedAt],
    ['CRM', true, '2026-10-19T02:00:00.000Z'],
  );
  assert.throws(() => t.update.execute(crm, { path: 'C:\\work\\landing' }), { code: 'PROJECT_ALREADY_ADDED' });
  t.folders.existing.delete('c:/work/landing'); // folder moved away
  assert.equal(t.queries.get(landing).state, 'missing');
  t.update.execute(landing, { path: 'C:\\work\\other' });
  assert.equal(t.queries.get(landing).state, 'ready');
  assert.throws(() => t.update.execute('p-99999999', { name: 'x' }), { code: 'PROJECT_NOT_FOUND' });
});

test('remove: only the shortcut goes, launch history stays; a missing folder can still be removed', async () => {
  const t = setup();
  const crm = t.add.execute({ path: 'C:\\work\\crm' });
  await t.launch.execute(crm, { mode: 'new' });
  t.folders.existing.delete('c:/work/crm');
  t.remove.execute(crm);
  assert.equal(t.projects.findById(crm), null);
  assert.equal(t.launches.items.length, 1);
  assert.throws(() => t.remove.execute(crm), { code: 'PROJECT_NOT_FOUND' });
});

test('list: pinned first then most recent; lastUsedAt = newest of Claude Code activity and launches; missing state', async () => {
  const t = setup();
  const crm = t.add.execute({ path: 'C:\\work\\crm' });
  const landing = t.add.execute({ path: 'C:\\work\\landing' });
  const other = t.add.execute({ path: 'C:\\work\\other', pinned: true });
  t.folders.lastConversation.set('c:/work/crm', '2026-10-19T05:00:00.000Z'); // opened outside the dashboard
  t.folders.git.set('c:/work/crm', { root: 'C:\\work\\crm', branch: 'main' });
  await t.launch.execute(landing, { mode: 'new' }); // 03:00
  t.folders.existing.delete('c:/work/other');

  const list = t.queries.list();
  assert.deepEqual(
    list.map((p) => p.id),
    [other, crm, landing],
  );
  const [o, c, l] = list;
  assert.deepEqual([o?.state, o?.allowedActions, o?.branch], ['missing', ['edit', 'remove'], null]);
  assert.deepEqual([c?.lastUsedAt, c?.branch, c?.lastLaunch], ['2026-10-19T05:00:00.000Z', 'main', null]);
  assert.deepEqual(
    [l?.lastUsedAt, l?.lastLaunch],
    ['2026-10-19T03:00:00.000Z', { at: '2026-10-19T03:00:00.000Z', mode: 'new', accountEmail: 'u-a@x.com' }],
  );
  assert.deepEqual(c?.allowedActions, ['launch', 'viewConversations', 'browseFiles', 'edit', 'remove']);
});

test('suggestions: folders Claude Code opened that are not projects, still usable, most recent first, no duplicates', () => {
  const t = setup();
  t.add.execute({ path: 'C:\\work\\crm' });
  t.folders.launched = ['C:\\work\\crm', 'C:\\work\\landing', 'c:\\WORK\\landing', 'C:\\gone', 'C:\\Users\\me', 'C:\\work\\other'];
  t.folders.lastConversation.set('c:/work/other', '2026-10-19T09:00:00.000Z');
  assert.deepEqual(t.queries.suggestions(), [
    { path: 'C:\\work\\other', lastUsedAt: '2026-10-19T09:00:00.000Z' },
    { path: 'C:\\work\\landing', lastUsedAt: null },
  ]);
});

test('inspectPath: suggested name, git root above the folder, already added', () => {
  const t = setup();
  t.add.execute({ path: 'C:\\work\\crm', name: 'CRM' });
  t.folders.git.set('c:/work/crm/apps/web', { root: 'C:\\work\\crm', branch: 'feat/x' });
  assert.deepEqual(t.queries.inspectPath('C:\\work\\crm\\apps\\web'), {
    path: 'C:\\work\\crm\\apps\\web',
    suggestedName: 'web',
    gitRoot: 'C:\\work\\crm',
    alreadyAdded: null,
  });
  assert.deepEqual(t.queries.inspectPath('C:\\work\\crm').alreadyAdded?.name, 'CRM');
  assert.throws(() => t.queries.inspectPath('relative\\path'), { code: 'PROJECT_PATH_NOT_ABSOLUTE' });
});

test('running: Claude Code processes counted for the deepest project containing their folder', async () => {
  const t = setup();
  const crm = t.add.execute({ path: 'C:\\work\\crm' });
  const web = t.add.execute({ path: 'C:\\work\\crm\\apps\\web' });
  t.sessions.push(
    running(1, 'C:\\work\\crm'),
    running(2, 'C:\\work\\crm\\apps\\web\\src'),
    running(3, 'C:\\work\\crm\\docs'),
    running(4, 'D:\\x'),
    running(5, null),
  );
  assert.deepEqual(await t.queries.running(), { [crm]: 2, [web]: 1 });
});

test('launch: a new conversation with an id made here, in the live ~/.claude, titled by the project, recorded', async () => {
  const t = setup();
  const crm = t.add.execute({ path: 'C:\\work\\crm', name: 'CRM' });
  const fresh = await t.launch.execute(crm, { mode: 'new' });
  assert.deepEqual(fresh, {
    mode: 'new',
    sessionId: UUID,
    cwd: 'C:\\work\\crm',
    terminal: 'powershell',
    accountEmail: 'a@x.com',
    forkedFrom: null,
    branchedFrom: null,
  });
  assert.deepEqual(t.launcher.opened[0]?.session, { kind: 'new', sessionId: UUID });
  assert.deepEqual(
    [t.launcher.opened[0]?.title, t.launcher.opened[0]?.target.envConfigDir],
    ['CRM', null],
    'the live ~/.claude, titled by the project',
  );
  assert.deepEqual(
    t.launches.items.map((l) => [l.mode, l.accountId, l.sessionId.slice(0, 4)]),
    [['new', 'a', '1111']],
  );
  assert.equal(t.events.events.filter((e) => e.type === 'ProjectLaunched').length, 1);
});

test('launch refused: no account on the machine, a switch running, a missing folder (nothing opened or recorded)', async () => {
  const t = setup();
  const crm = t.add.execute({ path: 'C:\\work\\crm' });
  t.setOwner({ id: 'live', email: null });
  await assert.rejects(t.launch.execute(crm, { mode: 'new' }), { code: 'NO_ACTIVE_ACCOUNT' });
  t.setOwner({ id: 'a', email: 'a@x.com' });
  t.setLock({ pid: 7, purpose: 'switch to b' });
  await assert.rejects(t.launch.execute(crm, { mode: 'new' }), { code: 'SWITCH_IN_PROGRESS' });
  t.setLock(null);
  t.folders.existing.delete('c:/work/crm');
  await assert.rejects(t.launch.execute(crm, { mode: 'new' }), { code: 'WORK_DIR_NOT_FOUND', params: { dir: 'C:\\work\\crm' } });
  assert.deepEqual([t.launcher.opened.length, t.launches.items.length], [0, 0]);

  t.folders.existing.add('c:/work/crm');
  t.setOwner({ id: 'live', email: 'someone@x.com' }); // logged in, but not an account of the dashboard
  await t.launch.execute(crm, { mode: 'new' });
  assert.equal(t.launches.items[0]?.accountId, null);
});
