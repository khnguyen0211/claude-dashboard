// Conversation use cases over in-memory ports (plan 05 §5.4, §6): the indexer keeps the index in step with
// Claude Code's transcripts (new, unchanged, grown, rewritten, moved, deleted), the list shows what /resume
// would (nested projects, hidden -p sessions, search, marks, running), marks follow the policy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ConversationIndexer } from '../../../src/application/conversations/conversation-indexer.ts';
import { ConversationQueries } from '../../../src/application/conversations/conversation-queries.ts';
import { MarkConversation } from '../../../src/application/conversations/mark-conversation.ts';
import { Project } from '../../../src/domain/project/project.ts';
import { MemoryAccounts, account } from '../../support/account-fakes.ts';
import {
  FakeRunningSessions,
  FakeTranscripts,
  MemoryConversationIndex,
  MemoryConversationMarks,
  turn,
} from '../../support/conversation-fakes.ts';
import { FakeFolders, MemoryLaunches, MemoryProjects } from '../../support/project-fakes.ts';

const CRM = 'C:\\work\\crm';
const WEB = 'C:\\work\\crm\\apps\\web';
const A = 'a0000000-0000-4000-8000-000000000001';
const B = 'b0000000-0000-4000-8000-000000000002';
const C = 'c0000000-0000-4000-8000-000000000003';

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
  const queries = new ConversationQueries({
    projects,
    folders,
    index,
    marks,
    running,
    launches,
    accounts: new MemoryAccounts([account('a', 'u-a')]),
    indexer,
  });
  const mark = new MarkConversation({ conversations: queries, marks, now: () => new Date('2026-10-20T12:00:00Z') });
  return { projects, folders, transcripts, index, marks, running, launches, indexer, queries, mark };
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
  t.transcripts.put(CRM, A, [
    [
      { kind: 'meta', at: 't2', cwd: CRM, branch: null, version: null, startedFrom: 'terminal' },
      { kind: 'command', at: 't2', name: '/usage' },
    ],
  ]);
  await t.indexer.refresh();
  await assert.rejects(t.queries.get('p-c0000001', B), { code: 'CONVERSATION_NOT_FOUND' });
  await assert.rejects(t.mark.execute('p-c0000001', 'nope', { starred: true }), { code: 'CONVERSATION_NOT_FOUND' });
  const starred = await t.mark.execute('p-c0000001', A, { starred: true });
  assert.equal(starred.state, 'no-reply');
  assert.equal(starred.starred, true);
  t.folders.existing.delete('c:/work/crm');
  await assert.rejects(t.queries.list('p-c0000001'), { code: 'WORK_DIR_NOT_FOUND' });
});
