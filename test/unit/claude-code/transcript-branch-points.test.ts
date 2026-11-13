// Branch points of a conversation's turns (plans/09 §4.1a) and the leaf rule they depend on (§4.1b):
//   - the point of turn N = the nearest user / assistant message above turn N+1's prompt (all of turn N kept: parallel
//     tools, the last tool result); the last turn has none
//   - only a line of the conversation (types in `tree`) can be the leaf: a branch the Agent SDK writes ends with a title
//     line that HAS a uuid; taken as the leaf, the branch showed 0 turns (measured 11/11/2026, the "old rule" test below)
//   - real transcripts (2.1.304 fork, 2.1.322 source with an interrupted tool + /compact, an SDK branch resumed by
//     Claude Code): every point is a message on the active branch
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { TranscriptLineParser } from '../../../src/infrastructure/claude-code/conversations/transcript-line-parser.ts';
import { TranscriptTurnReader } from '../../../src/infrastructure/claude-code/conversations/transcript-turn-reader.ts';
import { assistantLine, jsonl, promptLine, toolResultLine } from '../../support/transcript-line-builders.ts';

const FIXTURES = path.resolve(import.meta.dirname, '..', '..', 'fixtures', 'claude-code');
const LINE_TYPES = JSON.parse(
  fs.readFileSync(
    path.resolve(
      import.meta.dirname,
      '..',
      '..',
      '..',
      'src',
      'infrastructure',
      'claude-code',
      'conversations',
      'transcript-line-types.json',
    ),
    'utf8',
  ),
) as { read: string[]; ignored: string[]; tree: string[] };
const fixture = (version: string, prefix: string) => {
  const dir = path.join(FIXTURES, version);
  return path.join(dir, fs.readdirSync(dir).find((n) => n.startsWith(prefix)) as string);
};

function tempFile(t: { after: (fn: () => void) => void }, content: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-points-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 't.jsonl');
  fs.writeFileSync(file, content);
  return file;
}

/** A title line as the Agent SDK 0.3.321 writes it at the end of a branch: a uuid, no parent. */
const sdkTitleLine = (uuid: string) =>
  JSON.stringify({ type: 'custom-title', customTitle: 'x (fork)', uuid, sessionId: 's', timestamp: '2026-11-11T00:00:00Z' });

/** Two turns, the first with parallel tool calls whose results come back out of order (plans/05 §5.6 shape). */
const TWO_TURNS = [
  promptLine('p1', null, 'sửa'),
  assistantLine('t1', 'p1', 'm1', { tool: 'Read' }),
  assistantLine('t2', 'p1', 'm1', { tool: 'Grep' }),
  toolResultLine('r2', 't2'),
  toolResultLine('r1', 't1'),
  assistantLine('a1', 'r1', 'm2', { text: 'xong' }),
  promptLine('p2', 'a1', 'tiếp'),
  assistantLine('a2', 'p2', 'm3', { text: 'ok' }),
];

test('the point of a turn is the message the next prompt hangs under; the last turn has none', async (t) => {
  const reader = new TranscriptTurnReader(TranscriptLineParser.load());
  const file = tempFile(t, jsonl(...TWO_TURNS));
  const page = await reader.page(file, null, 20);
  assert.deepEqual(page.branchPoints, ['a1', null]);
  assert.deepEqual(await reader.turnOfBranchPoint(file, 'a1'), { turn: 0, turns: 2 });
  assert.equal(await reader.turnOfBranchPoint(file, 'a2'), null, 'the end of the last turn is not a branch point');
  assert.equal(await reader.turnOfBranchPoint(file, 'r1'), null, 'a line inside a turn is not one');
});

test('a branch ending with the SDK title line (uuid, no parent) reads its turns; the old rule read none', async (t) => {
  const file = tempFile(t, jsonl(...TWO_TURNS, sdkTitleLine('title-1')));
  const reader = new TranscriptTurnReader(TranscriptLineParser.load());
  assert.equal((await reader.page(file, null, 20)).total, 2, 'leaf = the last line of the conversation');
  // The rule before plans/09: every line with a uuid could be the leaf (this is the bug, kept as proof it was red)
  const old = new TranscriptTurnReader(new TranscriptLineParser({ ...LINE_TYPES, tree: [...LINE_TYPES.read, ...LINE_TYPES.ignored] }));
  assert.equal((await old.page(file, null, 20)).total, 0);
});

test('real transcripts: every point is a user / assistant message; an SDK branch resumed by Claude Code reads right', async () => {
  const reader = new TranscriptTurnReader(TranscriptLineParser.load());
  const typeOf = (file: string) => {
    const byId = new Map(
      fs
        .readFileSync(file, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map((l) => JSON.parse(l) as { uuid?: string; type: string })
        .map((l) => [l.uuid, l.type]),
    );
    return (id: string) => byId.get(id);
  };
  const fork = fixture('2.1.304', 'root-fork-');
  assert.deepEqual((await reader.page(fork, null, 20)).branchPoints, ['ade74d4c-b456-443a-8c13-d4fc7cb04501', null]);

  // 2.1.322: APPLE · BANANA · an interrupted Bash tool · ok · /compact · ok (test/real-claude/turn-branch.real.js)
  const source = fixture('2.1.322', 'turn-branch-source-');
  const page = await reader.page(source, null, 20);
  assert.equal(page.total, 5);
  assert.equal(page.branchPoints.at(-1), null);
  const type = typeOf(source);
  for (const point of page.branchPoints.slice(0, -1)) assert.match(type(point as string) ?? '', /^(user|assistant)$/);

  // The branch after turn 0, then resumed by Claude Code 2.1.322 with one prompt: turn 0 + that prompt
  assert.equal((await reader.page(fixture('2.1.322', 'turn-branch-branch-'), null, 20)).total, 2);
});
