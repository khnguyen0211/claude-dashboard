// Which lines make the conversation as it is now (plan 05 §5.6): the prompts on the path from the last line back
// (a /rewind leaves the old branch in the file), the lines of those prompts' turns even on parallel tool branches,
// across a compaction (real 2.1.304 fixture), never a sidechain; a broken tree never hangs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ActiveChain } from '../../../src/infrastructure/claude-code/conversations/transcript-active-chain.ts';
import { TranscriptLineParser } from '../../../src/infrastructure/claude-code/conversations/transcript-line-parser.ts';
import { assistantLine, promptLine, toolResultLine } from '../../support/transcript-line-builders.ts';

const parser = TranscriptLineParser.load();
const FIXTURES = path.resolve(import.meta.dirname, '..', '..', 'fixtures', 'claude-code', '2.1.304');

/** The chain of `lines` and, for each shown line, what it says (prompt text, reply text or tool name). */
function shown(lines: readonly string[]) {
  const chain = new ActiveChain();
  const offsets = new Map<number, string>();
  let offset = 0;
  for (const raw of lines) {
    const parsed = parser.parse(raw);
    if (parsed.link) chain.add(parsed.link, offset, raw.length, parsed.facts);
    offsets.set(offset, raw);
    offset += raw.length + 1;
  }
  return chain.lines().map((l) => {
    const f = parser.parse(offsets.get(l.offset) as string).facts.find((x) => ['prompt', 'reply', 'tool', 'compact'].includes(x.kind));
    if (!f) return '?';
    return f.kind === 'prompt' ? `> ${f.text}` : f.kind === 'reply' ? f.text : f.kind === 'tool' ? `tool ${f.name}` : 'compact';
  });
}

test('a rewound branch stays in the file but is not the conversation; the newest branch is', () => {
  const lines = [
    promptLine('p1', null, 'một'),
    assistantLine('a1', 'p1', 'm1', { text: 'trả lời một' }),
    promptLine('p2', 'a1', 'hai (bị rewind)'),
    assistantLine('a2', 'p2', 'm2', { text: 'trả lời hai cũ' }),
    promptLine('p2b', 'a1', 'hai mới'), // Esc Esc back to "after a1", then a new prompt
    assistantLine('a2b', 'p2b', 'm3', { text: 'trả lời hai mới' }),
  ];
  assert.deepEqual(shown(lines), ['> một', 'trả lời một', '> hai mới', 'trả lời hai mới']);
});

test('parallel tool calls branch off the path inside a turn and still belong to it; tool results never show', () => {
  const lines = [
    promptLine('p1', null, 'sửa'),
    assistantLine('t1', 'p1', 'm1', { tool: 'Read' }),
    assistantLine('t2', 'p1', 'm1', { tool: 'Grep' }), // sibling of t1: off the path from the leaf
    toolResultLine('r2', 't2'),
    toolResultLine('r1', 't1'),
    assistantLine('a1', 'r1', 'm2', { text: 'xong' }),
  ];
  assert.deepEqual(shown(lines), ['> sửa', 'tool Read', 'tool Grep', 'xong']);
});

test('a compaction is crossed through its logical parent (real /compact transcript of 2.1.304)', () => {
  const file = fs.readdirSync(FIXTURES).find((n) => n.startsWith('sub-sub-')) as string;
  const lines = fs.readFileSync(path.join(FIXTURES, file), 'utf8').split('\n').filter(Boolean);
  const got = shown(lines);
  assert.equal(got[0], '> Reply with the single word sub and nothing else');
  assert.ok(got.includes('compact'), 'the compaction marks the turn');
});

/**
 * Claude Code 2.1.358 (real transcript, 26/12/2026, structure only): the boundary's logical parent is the id of a line that was
 * never written to the file, so following it alone lost every turn before a /compact.
 */
const COMPACTED = path.resolve(FIXTURES, '..', '2.1.358', 'compacted-structure-only.jsonl');

test('a compaction whose logical parent is not in the file continues the line before it (real /compact of 2.1.358)', () => {
  const lines = fs.readFileSync(COMPACTED, 'utf8').split('\n').filter(Boolean);
  const got = shown(lines).filter((l) => l.startsWith('>') || l === 'compact');
  assert.deepEqual(got, [
    '> Remember the code word APPLE. Reply with the single word ok',
    '> Remember BANANA too. Reply with the single word ok',
    'compact',
    '> Reply with the single word ok',
  ]);
});

test('that fallback is for a compaction only: a rewound branch before it stays out', () => {
  const boundary = JSON.stringify({
    type: 'system',
    subtype: 'compact_boundary',
    uuid: 'c',
    parentUuid: null,
    logicalParentUuid: 'never-written',
  });
  const lines = [
    promptLine('p1', null, 'one'),
    promptLine('p2', 'p1', 'two, rewound'),
    promptLine('p2b', 'p1', 'two'),
    boundary,
    promptLine('p3', 'c', 'three'),
    promptLine('p4', 'gone', 'an ordinary line with a missing parent'),
  ];
  assert.deepEqual(shown(lines.slice(0, 5)), ['> one', '> two', 'compact', '> three']);
  assert.deepEqual(shown(lines), ['> an ordinary line with a missing parent']);
});

test('a missing parent or a loop ends the walk instead of hanging; lines before any prompt do not show', () => {
  const lines = [
    assistantLine('a0', 'gone', 'm0', { text: 'trước prompt' }),
    promptLine('x', 'y', 'vòng'),
    assistantLine('y', 'x', 'm1', { text: 'lặp' }),
  ];
  assert.deepEqual(shown(lines), ['> vòng', 'lặp']);
});

test('no tree links at all (a format without parents): degrades to the lines in file order instead of nothing', () => {
  const lines = [
    promptLine('p1', null, 'một'),
    assistantLine('a1', null as unknown as string, 'm1', { text: 'đáp' }),
    promptLine('p2', null, 'hai'),
  ];
  assert.deepEqual(shown(lines), ['> một', 'đáp', '> hai']);
});
