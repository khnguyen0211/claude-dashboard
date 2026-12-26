// Opening a project with an account of its own, side by side with the machine's one (plans/16 §4, rows 2–5): which config
// the terminal gets, that the account's folder is prepared under the machine lock first, and what refuses.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LaunchAccounts } from '../../../src/application/projects/launch-account.ts';
import { OpenFolder } from '../../../src/application/projects/open-folder.ts';
import { TerminalOpening } from '../../../src/application/projects/terminal-opening.ts';
import { type LaunchRequest } from '../../../src/application/projects/launch-project.ts';
import type { ConversationView } from '../../../src/application/conversations/conversation-view.ts';
import type { IndexedConversation } from '../../../src/application/ports/conversation-index.ts';
import { AccountReader } from '../../../src/application/accounts/account-reader.ts';
import { emptySummary } from '../../../src/domain/conversation/conversation-summary.ts';
import { Project } from '../../../src/domain/project/project.ts';
import { DEFAULT_SETTINGS } from '../../../src/domain/settings/app-settings.ts';
import { DomainError } from '../../../src/domain/shared/domain-error.ts';
import { FakeConfigs, LIVE_DIR, MemoryAccounts, MemoryActivations, RecordingEvents, account } from '../../support/account-fakes.ts';
import { FakeTurnBrancher, MemoryTurnBranchLog } from '../../support/conversation-fakes.ts';
import { FakeFolders, MemoryLaunches, MemoryProjects, RecordingLauncher, launchProjectOver } from '../../support/project-fakes.ts';

const CRM = 'C:\\work\\crm';
const CHOSEN = '11111111-2222-4333-8444-555555555555';
const MADE = '99999999-2222-4333-8444-555555555555';

/** a = the machine's account, b = connected, c = logged out. */
function setup() {
  const projects = new MemoryProjects();
  projects.save(new Project({ id: 'p-c0000001', name: 'CRM', path: CRM, color: '#c96442', pinned: false, createdAt: '', updatedAt: '' }));
  const configs = new FakeConfigs().logIn(LIVE_DIR, 'u-a').logIn('/home/.claude-b', 'u-b');
  const accounts = new MemoryAccounts([account('a', 'u-a'), account('b', 'u-b'), account('c', 'u-c')]);
  const reader = new AccountReader({ accounts, configs, activations: new MemoryActivations() });
  const trace: string[] = [];
  let held = false;
  let unmerged = false;
  let prepareFails = false;
  /** A switch of another process, begun while the conversation is looked up. */
  let duringLookup = () => {};
  let switching = false;
  const launcher = new RecordingLauncher();
  const launches = new MemoryLaunches();
  const events = new RecordingEvents();
  const branches = new MemoryTurnBranchLog();
  const brancher = new FakeTurnBrancher();
  const row = { summary: { ...emptySummary(CHOSEN), homeCwd: CRM }, file: 'x.jsonl' } as unknown as IndexedConversation;
  const deps = {
    projects,
    folders: new FakeFolders(CRM),
    accounts: new LaunchAccounts({
      owner: () => reader.configOwner(),
      reader,
      legacy: { hasUnmergedData: () => unmerged, settleEmpty: () => {} },
      workspaces: {
        prepare: (vault, id) => {
          trace.push(`prepare ${id} in ${vault.dir} ${held ? 'locked' : 'UNLOCKED'}, opened ${launcher.opened.length}`);
          if (prepareFails) throw new DomainError('ACCOUNT_WORKSPACE_NOT_READY', { dir: vault.dir });
        },
      },
      lock: {
        acquire: () => {
          held = true;
          return { release: () => void (held = false) };
        },
      },
    }),
    lock: { holder: () => (switching ? { pid: 9, purpose: 'switch' } : null) },
    conversations: { get: async () => (duringLookup(), { sessionId: CHOSEN, state: 'ready' }) as ConversationView },
    index: { get: () => row },
    launcher,
    launches,
    settings: { all: () => DEFAULT_SETTINGS },
    events,
    turnBranches: { brancher, branches, transcripts: { turnOfBranchPoint: async () => ({ turn: 1, turns: 3 }) } },
    indexer: { refresh: async () => undefined },
    newSessionId: () => MADE,
  };
  const launch = launchProjectOver(deps);
  return {
    openFolder: new OpenFolder({ ...deps, terminals: new TerminalOpening(deps) }),
    open: (request: LaunchRequest) => launch.execute('p-c0000001', request),
    launcher,
    launches,
    events,
    branches,
    brancher,
    trace,
    configs,
    whileLookingUp: (what: () => void) => (duringLookup = what),
    switchRuns: (on: boolean) => (switching = on),
    isHeld: () => held,
    set: { unmerged: () => (unmerged = true), prepareFails: () => (prepareFails = true) },
  };
}

test("no account asked for (or the machine's own id): ~/.claude, nothing prepared", async () => {
  const t = setup();
  for (const accountId of [undefined, null, 'a']) {
    const r = await t.open({ mode: 'new', ...(accountId === undefined ? {} : { accountId }) });
    assert.equal(r.accountEmail, 'u-a@x.com');
  }
  assert.deepEqual(
    t.launcher.opened.map((o) => [o.target.envConfigDir, o.title]),
    [
      [null, 'CRM'],
      [null, 'CRM'],
      [null, 'CRM'],
    ],
  );
  assert.deepEqual(t.trace, []);
});

test('another account: its folder is prepared under the lock, then the terminal opens on it and says whose it is', async () => {
  const t = setup();
  const r = await t.open({ mode: 'new', accountId: 'b' });
  assert.equal(r.accountEmail, 'u-b@x.com');
  assert.deepEqual(t.trace, ['prepare b in /home/.claude-b locked, opened 0']);
  assert.equal(t.isHeld(), false, 'released before the terminal needs it');
  const [opened] = t.launcher.opened;
  assert.deepEqual([opened?.target.envConfigDir, opened?.title, opened?.cwd], ['/home/.claude-b', 'CRM · u-b@x.com', CRM]);
  assert.deepEqual(
    t.launches.items.map((l) => [l.accountId, l.sessionId]),
    [['b', MADE]],
  );
});

test('continue, copy and branch of a conversation with another account; a copy says what it copies', async () => {
  const t = setup();
  await t.open({ mode: 'resume', sessionId: CHOSEN, accountId: 'b' });
  await t.open({ mode: 'fork', sessionId: CHOSEN, accountId: 'b' });
  await t.open({ mode: 'turn-branch', sessionId: CHOSEN, branchPoint: 'm-1', accountId: 'b' });
  assert.deepEqual(
    t.launcher.opened.map((o) => [o.session.kind, o.target.envConfigDir]),
    [
      ['resume', '/home/.claude-b'],
      ['fork', '/home/.claude-b'],
      ['resume', '/home/.claude-b'],
    ],
  );
  const launched = t.events.events.flatMap((e) => (e.type === 'ProjectLaunched' ? [e.copyOf] : []));
  assert.deepEqual(launched, [null, CHOSEN, CHOSEN]);
});

test('refused, nothing written or opened: logged out, unknown, a folder from the old model', async () => {
  const t = setup();
  await assert.rejects(t.open({ mode: 'new', accountId: 'c' }), { code: 'ACCOUNT_NOT_CONNECTED' });
  await assert.rejects(t.open({ mode: 'new', accountId: 'zz' }), { code: 'ACCOUNT_NOT_FOUND' });
  t.set.unmerged();
  await assert.rejects(t.open({ mode: 'new', accountId: 'b' }), { code: 'LEGACY_DATA_NOT_MERGED' });
  assert.deepEqual([t.trace, t.launcher.opened, t.launches.items], [[], [], []]);
});

test('the folder cannot be prepared: no terminal (it would start with an empty setup), the lock is free again', async () => {
  const t = setup();
  t.set.prepareFails();
  await assert.rejects(t.open({ mode: 'new', accountId: 'b' }), { code: 'ACCOUNT_WORKSPACE_NOT_READY' });
  assert.deepEqual([t.launcher.opened.length, t.launches.items.length, t.isHeld()], [0, 0, false]);
  await assert.rejects(t.open({ mode: 'turn-branch', sessionId: CHOSEN, branchPoint: 'm-1', accountId: 'b' }), {
    code: 'TURN_BRANCH_OPEN_FAILED',
  });
});

test('T7: a switch that begins while the conversation is looked up: no terminal; a branch already made says it did not open', async () => {
  const t = setup();
  t.whileLookingUp(() => t.switchRuns(true));
  await assert.rejects(t.open({ mode: 'resume', sessionId: CHOSEN }), { code: 'SWITCH_IN_PROGRESS' });
  t.switchRuns(false);
  await assert.rejects(t.open({ mode: 'turn-branch', sessionId: CHOSEN, branchPoint: 'm-1' }), { code: 'TURN_BRANCH_OPEN_FAILED' });
  assert.deepEqual([t.launcher.opened, t.launches.items, t.trace], [[], [], []]);
});

test('T7: a switch that ended meanwhile: the chosen account opens where its token is NOW', async () => {
  const t = setup();
  t.whileLookingUp(() => t.configs.logIn(LIVE_DIR, 'u-b').logIn('/home/.claude-a', 'u-a').logOut('/home/.claude-b'));
  const r = await t.open({ mode: 'resume', sessionId: CHOSEN, accountId: 'a' });
  assert.deepEqual(
    [r.accountEmail, t.launcher.opened[0]?.target.envConfigDir, t.launches.items[0]?.accountId],
    ['u-a@x.com', '/home/.claude-a', 'a'],
  );
});

test('C5: any folder opens through the same steps as a project, and says so: an event every time, recorded when the conversation is known', async () => {
  const t = setup();
  const open = (mode: 'new' | 'choose', path = CRM, accountId: string | null = null) => t.openFolder.execute({ path, mode, accountId });
  assert.deepEqual(await open('new', CRM, 'b'), { cwd: CRM, accountEmail: 'u-b@x.com' });
  await open('choose');
  assert.deepEqual(
    t.launcher.opened.map((o) => [o.title, o.session.kind, o.target.envConfigDir]),
    [
      ['CRM · u-b@x.com', 'new', '/home/.claude-b'],
      ['CRM', 'choose', null],
    ],
  );
  assert.deepEqual(
    t.events.events.map((e) => (e.type === 'ProjectLaunched' ? [e.projectId, e.sessionId, e.mode, e.copyOf] : e.type)),
    [
      ['p-c0000001', MADE, 'new', null],
      ['p-c0000001', null, 'choose', null],
    ],
  );
  assert.deepEqual(
    t.launches.items.map((l) => [l.projectId, l.accountId, l.sessionId]),
    [['p-c0000001', 'b', MADE]],
  );
  t.switchRuns(true);
  await assert.rejects(open('new'), { code: 'SWITCH_IN_PROGRESS' });
  assert.equal(t.launcher.opened.length, 2);
});
