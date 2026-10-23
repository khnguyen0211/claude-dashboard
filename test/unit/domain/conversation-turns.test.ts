// Turns as the owner reads them again (plan 05 §5.6): a turn starts at a prompt; Claude's text blocks of one message
// join, other messages are other paragraphs; tools are counted by name in first-use order; long text is cut; a
// compaction marks the turn it followed; nothing before the first prompt of a page shows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foldTurns, TURN_TEXT_CHARS } from '../../../src/domain/conversation/conversation-turns.ts';
import type { TranscriptFact } from '../../../src/domain/conversation/transcript-fact.ts';

const prompt = (text: string, at = '2026-10-21T10:00:00Z'): TranscriptFact => ({ kind: 'prompt', at, text });
const reply = (messageId: string, text: string): TranscriptFact => ({ kind: 'reply', at: null, messageId, text });
const tool = (messageId: string, name: string): TranscriptFact => ({ kind: 'tool', at: null, messageId, name, brief: 'a.ts' });

test('a turn per prompt; one message joins its text blocks; tools by name in first-use order; text after a tool is new', () => {
  const turns = foldTurns([
    { kind: 'meta', at: null, cwd: null, branch: null, version: null, startedFrom: null },
    reply('m0', 'before any prompt: not shown'),
    prompt('Sửa đăng nhập', '2026-10-21T10:00:00Z'),
    reply('m1', 'Đọc code'),
    reply('m1', 'trước đã'),
    tool('m1', 'Read'),
    reply('m1', 'Xong đọc'),
    tool('m2', 'Bash'),
    tool('m3', 'Read'),
    tool('m3', 'Bash'),
    reply('m4', 'Đã sửa'),
    { kind: 'usage', key: 'k', model: 'haiku', input: 1, output: 1, cacheWrite: 0, cacheRead: 0 },
    prompt('Chạy test', '2026-10-21T11:00:00Z'),
  ]);
  assert.deepEqual(turns, [
    {
      index: 0,
      at: '2026-10-21T10:00:00Z',
      prompt: 'Sửa đăng nhập',
      reply: ['Đọc code\n\ntrước đã', 'Xong đọc', 'Đã sửa'],
      tools: [
        { name: 'Read', count: 2 },
        { name: 'Bash', count: 2 },
      ],
      cut: false,
      compacted: false,
    },
    { index: 1, at: '2026-10-21T11:00:00Z', prompt: 'Chạy test', reply: [], tools: [], cut: false, compacted: false },
  ]);
});

test('indexes start at the page first turn; a compaction marks the turn it followed', () => {
  const turns = foldTurns([prompt('a'), reply('m1', 'x'), { kind: 'compact', at: null }, prompt('b')], 40);
  assert.deepEqual(
    turns.map((t) => [t.index, t.prompt, t.compacted]),
    [
      [40, 'a', true],
      [41, 'b', false],
    ],
  );
  assert.deepEqual(foldTurns([reply('m', 'no prompt'), { kind: 'compact', at: null }]), []);
});

test('text longer than the limit is cut by characters (never inside a surrogate pair) and the turn says so', () => {
  const long = '😀'.repeat(TURN_TEXT_CHARS + 5);
  const [t] = foldTurns([prompt('ngắn'), reply('m', long)]);
  assert.equal(t?.cut, true);
  assert.equal([...(t?.reply[0] ?? '')].length, TURN_TEXT_CHARS + 1); // + "…"
  assert.ok(t?.reply[0]?.endsWith('😀…'));
  const [p] = foldTurns([prompt('x'.repeat(TURN_TEXT_CHARS + 1))]);
  assert.equal(p?.cut, true);
  assert.equal(foldTurns([prompt('x'.repeat(TURN_TEXT_CHARS))])[0]?.cut, false);
});
