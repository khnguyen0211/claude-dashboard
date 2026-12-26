// The list of running sessions the pages share (src/infrastructure/claude-code/shared-session-list.ts): one reading for whoever
// asks within a few seconds, a new one after something was opened or closed, a failed one never kept.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ClaudeSession } from '../../../src/application/ports/claude-session-manager.ts';
import { SharedSessionList } from '../../../src/infrastructure/claude-code/shared-session-list.ts';
import { session } from '../../support/switch-fakes.ts';

function setup() {
  let now = 1000;
  const machine = { sessions: [session(1)] as ClaudeSession[], reads: 0, fails: false };
  const shared = new SharedSessionList(
    {
      list: async () => {
        machine.reads++;
        const { sessions } = machine;
        await Promise.resolve();
        if (machine.fails) throw new Error('PowerShell failed');
        return { sessions, unread: [] };
      },
    },
    () => now,
  );
  return { shared, machine, wait: (ms: number) => (now += ms), pids: async () => (await shared.list()).sessions.map((s) => s.pid) };
}

test('C4: whoever asks at once or within 5 s shares one reading; later it is read again', async () => {
  const t = setup();
  await Promise.all([t.shared.list(), t.shared.list(), t.shared.bySessionId()]);
  t.wait(4999);
  await t.shared.list();
  assert.equal(t.machine.reads, 1);
  t.wait(1);
  await t.shared.list();
  assert.equal(t.machine.reads, 2);
});

test('C4: something was opened or closed: the next one reads again, also while an older reading is on its way', async () => {
  const t = setup();
  const before = t.pids();
  t.machine.sessions = [session(1), session(2)];
  t.shared.forget();
  assert.deepEqual([await t.pids(), await before], [[1, 2], [1]]);
  assert.deepEqual(await t.pids(), [1, 2], 'the older answer does not take its place');
});

test('C4: a failed reading is told to who asked and not kept', async () => {
  const t = setup();
  t.machine.fails = true;
  await assert.rejects(t.shared.list(), /PowerShell/);
  t.machine.fails = false;
  assert.deepEqual(await t.pids(), [1]);
});

test('by session id: only what Claude Code named, background told apart', async () => {
  const t = setup();
  t.machine.sessions = [
    session(1),
    { ...session(2), sessionId: 'AB', kind: 'background' },
    { ...session(3), sessionId: 'cd', kind: 'interactive' },
  ];
  assert.deepEqual(
    [...(await t.shared.bySessionId())],
    [
      ['ab', 'background'],
      ['cd', 'interactive'],
    ],
  );
});

test('R10: a reading that takes longer than it is kept is still shared by whoever asks meanwhile', async () => {
  let now = 0;
  let reads = 0;
  let answer: (list: { sessions: ClaudeSession[]; unread: never[] }) => void = () => {};
  const shared = new SharedSessionList({ list: () => (reads++, new Promise((resolve) => (answer = resolve))) }, () => now);
  const first = shared.list();
  now = 12_000;
  const second = shared.list();
  answer({ sessions: [session(1)], unread: [] });
  assert.deepEqual([(await first).sessions.length, (await second).sessions.length, reads], [1, 1, 1]);
  now = 16_000;
  await shared.list();
  assert.equal(reads, 1, 'kept 5 s from the answer on');
  now = 17_001;
  void shared.list();
  assert.equal(reads, 2);
});
