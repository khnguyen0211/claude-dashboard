// Conversation use cases over in-memory ports (plan 05 §5.4, §5.9, §6): the indexer keeps the index in step with
// Claude Code's transcripts (new, unchanged, grown, rewritten, moved, deleted), the list shows what /resume
// would (nested projects, hidden -p sessions, search, marks, running), marks follow the policy, turns are read
// page by page, and a chosen conversation is resumed / copied where Claude Code keeps it (running ones ask first).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ConversationIndexer } from '../../../src/application/conversations/conversation-indexer.ts';
import { ConversationQueries } from '../../../src/application/conversations/conversation-queries.ts';
import { MarkConversation } from '../../../src/application/conversations/mark-conversation.ts';
import { LaunchProject } from '../../../src/application/projects/launch-project.ts';
import { Project } from '../../../src/domain/project/project.ts';
import { MemoryAccounts, RecordingEvents, account } from '../../support/account-fakes.ts';
import {
  FakeRunningSessions,
  FakeTranscripts,
  FakeTurnBrancher,
  MemoryConversationIndex,
  MemoryConversationMarks,
  MemoryTurnBranchLog,
  turn,
} from '../../support/conversation-fakes.ts';
import { FakeFolders, MemoryLaunches, MemoryProjects, RecordingLauncher, machineAccountOnly } from '../../support/project-fakes.ts';
import { DEFAULT_SETTINGS } from '../../../src/domain/settings/app-settings.ts';

const CRM = 'C:\\work\\crm';
const WEB = 'C:\\work\\crm\\apps\\web';
const A = 'a0000000-0000-4000-8000-000000000001';
const B = 'b0000000-0000-4000-8000-000000000002';
const C = 'c0000000-0000-4000-8000-000000000003';
const COPY = 'f0000000-0000-4000-8000-00000000000f';

const project = (id: string, path: string) =>
  new Project({
    id,
    name: id,
    path,
    color: '#c96442',
    pinned: false,
    createdAt: '2026-10-20T00:00:00Z',
    updatedAt: '2026-10-20T00:00:00Z',
  });

function setup() {
  const projects = new MemoryProjects();
  projects.save(project('p-c0000001', CRM));
  projects.save(project('p-e0000001', WEB));
  const folders = new FakeFolders(CRM, WEB);
  const transcripts = new FakeTranscripts();
  const index = new MemoryConversationIndex();
  const marks = new MemoryConversationMarks();
  const running = new FakeRunningSessions();
  const launches = new MemoryLaunches();
  const indexer = new ConversationIndexer({ projects, folders, transcripts, index, marks });
  const branches = new MemoryTurnBranchLog();
  const brancher = new FakeTurnBrancher();
  const queries = new ConversationQueries({
    projects,
    folders,
    index,
    marks,
    running,
    launches,
    accounts: new MemoryAccounts([account('a', 'u-a')]),
    indexer,
    transcripts,
    branches,
    turnBranching: () => brancher.available().state !== 'unavailable',
  });
  const mark = new MarkConversation({ conversations: queries, marks, now: () => new Date('2026-10-20T12:00:00Z') });
  const launcher = new RecordingLauncher();
  const launch = new LaunchProject({
    projects,
    folders,
    accounts: machineAccountOnly(() => ({ id: 'a', email: 'a@x.com' })),
    lock: { holder: () => null },
    conversations: queries,
    index,
    launcher,
    launches,
    settings: { all: () => DEFAULT_SETTINGS },
    events: new RecordingEvents(),
    turnBranches: { brancher, transcripts, branches },
    indexer,
    newSessionId: () => COPY,
  });
  return { projects, folders, transcripts, index, marks, running, launches, indexer, queries, mark, launcher, launch, branches, brancher };
}

const ids = (list: { items: readonly { sessionId: string }[] }) => list.items.map((c) => c.sessionId);

test('indexer: a new transcript is read once; unchanged ones are skipped; a grown one is read from where it stopped', async () => {
  const t = setup();
  const file = t.transcripts.put(CRM, A, [turn(CRM, '2026-10-20T10:00:00Z', 'Sửa đăng nhập')]);
  await t.indexer.refresh('p-c0000001');
  await t.indexer.refresh('p-c0000001');
  assert.deepEqual(t.transcripts.reads, [{ file, from: 0 }]);
  t.transcripts.append(file, turn(CRM, '2026-10-20T11:00:00Z', 'Chạy test'));
  await t.indexer.refresh('p-c0000001');
  assert.deepEqual(t.transcripts.reads.at(-1), { file, from: 1 });
  const row = t.index.get(A);
  assert.equal(row?.summary.prompts, 2);
  assert.equal(row?.summary.firstPrompt, 'Sửa đăng nhập');
  assert.equal(row?.homeCwdKey, 'c:/work/crm');
});

test('indexer: a rewritten (smaller) file is read again from the start; a session /cd moved is read at its new place', async () => {
  const t = setup();
  const file = t.transcripts.put(CRM, A, [turn(CRM, 't1', 'one'), turn(CRM, 't2', 'two')]);
  await t.indexer.refresh();
  t.transcripts.put(CRM, A, [turn(CRM, 't3', 'rewritten')]);
  await t.indexer.refresh();
  assert.deepEqual(t.transcripts.reads.at(-1), { file, from: 0 });
  assert.equal(t.index.get(A)?.summary.prompts, 1);
  t.transcripts.files.delete(file);
  const moved = t.transcripts.put(WEB, A, [turn(CRM, 't3', 'rewritten'), turn(WEB, 't4', 'after /cd')]);
  await t.indexer.refresh();
  assert.equal(t.index.get(A)?.file, moved);
  assert.equal(t.index.get(A)?.summary.prompts, 2, 'read again from the start at the new place');
});

test('indexer: a transcript Claude Code deleted takes its row and the owner marks with it (decision 49)', async () => {
  const t = setup();
  const file = t.transcripts.put(CRM, A, [turn(CRM, 't1', 'one')]);
  t.transcripts.put(CRM, B, [turn(CRM, 't2', 'two')]);
  await t.indexer.refresh();
  t.marks.set(A, { starred: true });
  t.transcripts.files.delete(file);
  await t.indexer.refresh('p-c0000001');
  assert.equal(t.index.get(A), null);
  assert.equal(t.marks.marks.has(A), false);
  assert.ok(t.index.get(B));
});

test('indexer: a transcript read by an older reader (the parser changed) is read again from the start', async () => {
  const t = setup();
  const file = t.transcripts.put(CRM, A, [turn(CRM, 't1', 'one'), turn(CRM, 't2', 'two')]);
  await t.indexer.refresh();
  await t.indexer.refresh();
  assert.equal(t.transcripts.reads.length, 1, 'unchanged: not read again');
  t.transcripts.readerVersion = 2;
  await t.indexer.refresh();
  assert.deepEqual(t.transcripts.reads.at(-1), { file, from: 0 });
  assert.equal(t.index.get(A)?.readerVersion, 2);
  assert.equal(t.index.get(A)?.summary.prompts, 2, 'read once, not added to the old summary');
});

test('indexer: overlapping refreshes share one run (single-flight); progress only while running', async () => {
  const t = setup();
  t.transcripts.put(CRM, A, [turn(CRM, 't1', 'one')]);
  const all = t.indexer.refresh();
  assert.equal(t.indexer.refresh('p-c0000001'), all);
  await all;
  assert.equal(t.transcripts.reads.length, 1);
  assert.equal(t.indexer.progress('p-c0000001'), null);
});

test('indexer: refreshing every project while one is refreshing waits for it (never two runs over the same files)', async () => {
  const t = setup();
  t.transcripts.put(CRM, A, [turn(CRM, 't1', 'one')]);
  const one = t.indexer.refresh('p-c0000001');
  const all = t.indexer.refresh();
  await Promise.all([one, all]);
  assert.equal(t.transcripts.reads.length, 1, 'read once: the second run found it indexed');
  assert.equal(t.indexer.progress('p-c0000001'), null);
});

test('list: the deepest project owns a conversation; -p / SDK sessions are left out like /resume; newest first', async () => {
  const t = setup();
  t.transcripts.put(CRM, A, [turn(CRM, '2026-10-20T10:00:00Z', 'crm work')]);
  t.transcripts.put(WEB, B, [turn(WEB, '2026-10-20T11:00:00Z', 'web work')]);
  t.transcripts.put(CRM, C, [turn(CRM, '2026-10-20T12:00:00Z', 'script', { startedFrom: 'script' })]);
  await t.indexer.refresh();
  assert.deepEqual(ids(await t.queries.list('p-c0000001')), [A]);
  const web = await t.queries.list('p-e0000001');
  assert.deepEqual(ids(web), [B]);
  assert.equal(web.items[0]?.title, 'web work');
  assert.equal(web.items[0]?.cwdRel, '');
});

test('list: search without diacritics; ★ / ● filters; hidden only with "ẩn:"; a sub-folder is named', async () => {
  const t = setup();
  t.projects.remove('p-e0000001');
  t.transcripts.put(CRM, A, [turn(CRM, '2026-10-20T10:00:00Z', 'Sửa đăng nhập')]);
  t.transcripts.put(WEB, B, [turn(WEB, '2026-10-20T11:00:00Z', 'Chạy test')]);
  await t.indexer.refresh();
  t.marks.set(A, { starred: true });
  t.running.running.set(B, 'interactive');
  assert.deepEqual(ids(await t.queries.list('p-c0000001', { q: 'dang NHAP' })), [A]);
  assert.deepEqual(ids(await t.queries.list('p-c0000001', { starred: true })), [A]);
  assert.deepEqual(ids(await t.queries.list('p-c0000001', { running: true })), [B]);
  const b = (await t.queries.list('p-c0000001')).items.find((c) => c.sessionId === B);
  assert.equal(b?.cwdRel, 'apps\\web');
  assert.equal(b?.state, 'running');
  await t.mark.execute('p-c0000001', B, { hidden: true });
  assert.deepEqual(ids(await t.queries.list('p-c0000001')), [A]);
  assert.deepEqual(ids(await t.queries.list('p-c0000001', { q: 'ẩn:' })), [B]);
  assert.deepEqual(ids(await t.queries.list('p-c0000001', { q: 'an: chay' })), [B]);
});

test('list: the dashboard last launch (with the account email); an unreadable transcript has no title but can be resumed', async () => {
  const t = setup();
  t.transcripts.put(CRM, A, [turn(CRM, '2026-10-20T10:00:00Z', 'one')], false);
  await t.indexer.refresh();
  t.launches.record({
    projectId: 'p-c0000001',
    accountId: 'a',
    sessionId: A,
    mode: 'resume',
    cwd: CRM,
    launchedAt: '2026-10-20T11:00:00Z',
  });
  const [view] = (await t.queries.list('p-c0000001')).items;
  assert.equal(view?.title, null);
  assert.equal(view?.state, 'unreadable');
  assert.deepEqual(view?.allowedActions, ['resume', 'fork', 'star', 'hide']);
  assert.deepEqual(view?.lastLaunch, { at: '2026-10-20T11:00:00Z', accountEmail: 'u-a@x.com' });
});

test('mark: a field the request leaves out (undefined) keeps its value (hiding never drops the ★)', async () => {
  const t = setup();
  t.transcripts.put(CRM, A, [turn(CRM, 't1', 'one')]);
  await t.indexer.refresh();
  await t.mark.execute('p-c0000001', A, { starred: true });
  const hidden = await t.mark.execute('p-c0000001', A, { starred: undefined, hidden: true });
  assert.deepEqual([hidden.starred, hidden.hidden], [true, true]);
  assert.deepEqual(t.marks.marks.get(A), { starred: true, hidden: true });
});

test('get / mark: only a conversation of this project; a missing project folder refuses; no-reply can be starred', async () => {
  const t = setup();
  t.transcripts.put(WEB, B, [turn(WEB, 't1', 'web')]);
  // What /clear starts: the session's name carried over, a command, no reply yet (K12)
  t.transcripts.put(CRM, A, [
    [
      { kind: 'meta', at: 't2', cwd: CRM, branch: null, version: null, startedFrom: 'terminal' },
      { kind: 'customTitle', text: 'đăng nhập' },
      { kind: 'command', at: 't2', name: '/clear' },
    ],
  ]);
  // Only /usage ran: nothing to name it by -> not listed (decision 53)
  t.transcripts.put(CRM, C, [
    [
      { kind: 'meta', at: 't3', cwd: CRM, branch: null, version: null, startedFrom: 'terminal' },
      { kind: 'command', at: 't3', name: '/usage' },
    ],
  ]);
  await t.indexer.refresh();
  assert.deepEqual(ids(await t.queries.list('p-c0000001')), [A]);
  await assert.rejects(t.queries.get('p-c0000001', C), { code: 'CONVERSATION_NOT_FOUND' });
  await assert.rejects(t.queries.get('p-c0000001', B), { code: 'CONVERSATION_NOT_FOUND' });
  await assert.rejects(t.mark.execute('p-c0000001', 'nope', { starred: true }), { code: 'CONVERSATION_NOT_FOUND' });
  const starred = await t.mark.execute('p-c0000001', A, { starred: true });
  assert.equal(starred.state, 'no-reply');
  assert.equal(starred.starred, true);
  t.folders.existing.delete('c:/work/crm');
  await assert.rejects(t.queries.list('p-c0000001'), { code: 'WORK_DIR_NOT_FOUND' });
});

test('read: the latest turns first, older ones with before; unreadable format and a deleted transcript refuse', async () => {
  const t = setup();
  const prompts = Array.from({ length: 23 }, (_, i) => turn(CRM, `2026-10-20T10:${String(i).padStart(2, '0')}:00Z`, `câu ${i}`));
  const file = t.transcripts.put(CRM, A, prompts);
  t.transcripts.put(CRM, C, [turn(CRM, '2026-10-20T09:00:00Z', 'lạ')], false);
  t.transcripts.put(WEB, B, [turn(WEB, '2026-10-20T09:00:00Z', 'web')]);
  await t.indexer.refresh();
  const latest = await t.queries.read('p-c0000001', A);
  assert.deepEqual([latest.total, latest.hasMore, latest.turns.length, latest.turns[0]?.index], [23, true, 20, 3]);
  assert.deepEqual([latest.turns.at(-1)?.prompt, latest.turns.at(-1)?.reply], ['câu 22', ['ok']]);
  t.running.bySessionId = () => Promise.reject(new Error('claude agents must not be asked to read turns'));
  assert.equal((await t.queries.read('p-c0000001', A)).total, 23);
  const older = await t.queries.read('p-c0000001', A, 3);
  assert.deepEqual([older.hasMore, older.turns.map((x) => x.prompt)], [false, ['câu 0', 'câu 1', 'câu 2']]);
  await assert.rejects(t.queries.read('p-c0000001', C), { code: 'TRANSCRIPT_UNREADABLE' });
  await assert.rejects(t.queries.read('p-c0000001', B), { code: 'CONVERSATION_NOT_FOUND' });
  t.transcripts.files.delete(file);
  await assert.rejects(t.queries.read('p-c0000001', A), { code: 'CONVERSATION_NOT_FOUND' });
});

test('launch resume / fork: the chosen conversation, where Claude Code keeps it (else the project folder); a copy gets an id made here', async () => {
  const t = setup();
  const SUB = 'C:\\work\\crm\\api';
  t.folders.existing.add('c:/work/crm/api');
  t.transcripts.put(SUB, A, [turn(SUB, '2026-10-20T10:00:00Z', 'trong api')]);
  t.transcripts.put(CRM, C, [turn(CRM, '2026-10-20T10:00:00Z', 'lạ')], false);
  await t.indexer.refresh();

  const resumed = await t.launch.execute('p-c0000001', { mode: 'resume', sessionId: A });
  assert.deepEqual([resumed.mode, resumed.sessionId, resumed.cwd, resumed.forkedFrom], ['resume', A, SUB, null]);
  assert.deepEqual(t.launcher.opened.at(-1)?.session, { kind: 'resume', sessionId: A });
  const copied = await t.launch.execute('p-c0000001', { mode: 'fork', sessionId: A });
  assert.deepEqual([copied.mode, copied.sessionId, copied.forkedFrom], ['fork', COPY, A]);
  assert.deepEqual(t.launcher.opened.at(-1)?.session, { kind: 'fork', sessionId: A, copyId: COPY });
  assert.deepEqual(
    t.launches.items.map((l) => [l.mode, l.sessionId, l.cwd]),
    [
      ['resume', A, SUB],
      ['fork', COPY, SUB],
    ],
  );

  t.folders.existing.delete('c:/work/crm/api'); // the sub-folder is gone: open at the project, Claude Code finds it by id
  assert.equal((await t.launch.execute('p-c0000001', { mode: 'resume', sessionId: A })).cwd, CRM);
  const unreadable = await t.launch.execute('p-c0000001', { mode: 'resume', sessionId: C });
  assert.equal(unreadable.sessionId, C, 'an unknown format never blocks resume (decision 50)');
});

test('launch resume: running in a terminal asks first (open anyway / a copy), a background one only copies; refusals open nothing', async () => {
  const t = setup();
  t.transcripts.put(CRM, A, [turn(CRM, '2026-10-20T10:00:00Z', 'đang chạy')]);
  t.transcripts.put(CRM, B, [
    [
      { kind: 'meta', at: 't', cwd: CRM, branch: null, version: null, startedFrom: 'terminal' },
      { kind: 'customTitle', text: 'chưa trả lời' },
    ],
  ]);
  await t.indexer.refresh();
  t.running.running.set(A, 'interactive');
  await assert.rejects(t.launch.execute('p-c0000001', { mode: 'resume', sessionId: A }), { code: 'CONVERSATION_RUNNING' });
  assert.equal((await t.launch.execute('p-c0000001', { mode: 'resume', sessionId: A, ifRunning: 'open' })).mode, 'resume');
  assert.equal((await t.launch.execute('p-c0000001', { mode: 'resume', sessionId: A, ifRunning: 'fork' })).mode, 'fork');
  t.running.running.set(A, 'background');
  const opened = t.launcher.opened.length;
  for (const ifRunning of [null, 'open'] as const)
    await assert.rejects(t.launch.execute('p-c0000001', { mode: 'resume', sessionId: A, ifRunning }), {
      code: 'CONVERSATION_RUNNING_BACKGROUND',
    });
  assert.equal((await t.launch.execute('p-c0000001', { mode: 'fork', sessionId: A })).mode, 'fork');
  await assert.rejects(t.launch.execute('p-c0000001', { mode: 'resume', sessionId: B }), {
    code: 'CONVERSATION_ACTION_NOT_ALLOWED',
    params: { action: 'resume', state: 'no-reply' },
  });
  await assert.rejects(t.launch.execute('p-e0000001', { mode: 'resume', sessionId: A }), { code: 'CONVERSATION_NOT_FOUND' });
  assert.equal(t.launcher.opened.length, opened + 1, 'only the copy opened');
});

test('B4: a project taken off the list: once Claude Code deletes its transcript, the prompts and the ★ go too', async () => {
  const t = setup();
  const file = t.transcripts.put(CRM, A, [turn(CRM, 't1', 'one')]);
  t.transcripts.put(CRM, B, [turn(CRM, 't2', 'two')]);
  await t.indexer.refresh();
  t.marks.set(A, { starred: true });
  t.marks.set(B, { starred: true });
  t.projects.remove('p-c0000001');
  t.transcripts.files.delete(file);
  await t.indexer.refresh();
  assert.deepEqual([t.index.get(A), t.marks.marks.has(A)], [null, false]);
  assert.deepEqual([t.index.get(B)?.summary.firstPrompt, t.marks.marks.has(B)], ['two', true], 'still there for the day it is added again');
});

test('B4: the folder of transcripts cannot be read: nothing is forgotten', async () => {
  const t = setup();
  t.transcripts.put(CRM, A, [turn(CRM, 't1', 'one')]);
  await t.indexer.refresh();
  t.marks.set(A, { starred: true });
  t.transcripts.files.clear();
  t.transcripts.readable = false;
  await t.indexer.refresh();
  await t.indexer.refresh('p-c0000001');
  assert.deepEqual([t.index.get(A)?.summary.firstPrompt, t.marks.marks.has(A)], ['one', true]);
  t.transcripts.readable = true;
  await t.indexer.refresh();
  assert.equal(t.index.get(A), null);
});
