// A page of turns from a transcript on disk (plan 05 §5.6): the latest turns first, older ones with `before`, the
// facts of exactly the page's lines; a file that grew is scanned on, one that shrank is scanned again, a deleted one
// rejects; a real 2.1.304 transcript reads as the owner saw it (tools by name, no tool output).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { foldTurns } from '../../../src/domain/conversation/conversation-turns.ts';
import { TranscriptLineParser } from '../../../src/infrastructure/claude-code/conversations/transcript-line-parser.ts';
import { TranscriptTurnReader } from '../../../src/infrastructure/claude-code/conversations/transcript-turn-reader.ts';
import { assistantLine, jsonl, promptLine, toolResultLine } from '../../support/transcript-line-builders.ts';

const FIXTURES = path.resolve(import.meta.dirname, '..', '..', 'fixtures', 'claude-code', '2.1.304');
const parser = TranscriptLineParser.load();

function tempFile(t: { after: (fn: () => void) => void }, content: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-turns-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 't.jsonl');
  fs.writeFileSync(file, content);
  return file;
}

/** `n` turns: prompt "câu i", a tool call, its (secret) result, Claude's answer "đáp i". */
function turnsLines(n: number, from = 0, parent: string | null = null): string[] {
  const lines: string[] = [];
  for (let i = from; i < from + n; i++) {
    lines.push(
      promptLine(`p${i}`, parent, `câu ${i}`),
      assistantLine(`t${i}`, `p${i}`, `m${i}`, { tool: 'Bash' }),
      toolResultLine(`r${i}`, `t${i}`),
      assistantLine(`a${i}`, `r${i}`, `n${i}`, { text: `đáp ${i}` }),
    );
    parent = `a${i}`;
  }
  return lines;
}

async function page(reader: TranscriptTurnReader, file: string, before: number | null, size = 20) {
  const p = await reader.page(file, before, size);
  return { ...p, turns: foldTurns(p.facts, p.first) };
}

test('latest page first, older pages with before; each turn holds only its own lines, never tool output', async (t) => {
  const file = tempFile(t, jsonl(...turnsLines(45)));
  const reader = new TranscriptTurnReader(parser);
  const latest = await page(reader, file, null);
  assert.deepEqual([latest.first, latest.total, latest.turns.length], [25, 45, 20]);
  assert.deepEqual(latest.turns.at(-1), {
    index: 44,
    at: latest.turns.at(-1)?.at,
    prompt: 'câu 44',
    reply: ['đáp 44'],
    tools: [{ name: 'Bash', count: 1 }],
    cut: false,
    compacted: false,
  });
  const older = await page(reader, file, 25);
  assert.deepEqual([older.first, older.turns[0]?.prompt, older.turns.at(-1)?.prompt], [5, 'câu 5', 'câu 24']);
  const oldest = await page(reader, file, 5);
  assert.deepEqual([oldest.first, oldest.turns.length], [0, 5]);
  assert.deepEqual((await page(reader, file, 0)).turns, []);
  assert.ok(!JSON.stringify(latest.facts).includes('SECRET-OUTPUT'));
});

test('a grown file is scanned on from where it stopped; a shrunk one again from the start; a deleted one rejects', async (t) => {
  const file = tempFile(t, jsonl(...turnsLines(2)));
  const reader = new TranscriptTurnReader(parser);
  assert.equal((await page(reader, file, null)).total, 2);
  fs.appendFileSync(file, jsonl(...turnsLines(1, 2, 'a1')));
  const grown = await page(reader, file, null);
  assert.deepEqual([grown.total, grown.turns.at(-1)?.prompt], [3, 'câu 2']);
  fs.writeFileSync(file, jsonl(promptLine('q', null, 'viết lại')));
  const rewritten = await page(reader, file, null);
  assert.deepEqual([rewritten.total, rewritten.turns[0]?.prompt], [1, 'viết lại']);
  fs.rmSync(file);
  await assert.rejects(reader.page(file, null, 20));
});

test('real 2.1.304 transcripts: tools by name, the reply, /rename is not a turn; the compacted turn is marked', async () => {
  const reader = new TranscriptTurnReader(parser);
  const fixture = (prefix: string) => path.join(FIXTURES, fs.readdirSync(FIXTURES).find((n) => n.startsWith(prefix)) as string);
  const tools = await page(reader, fixture('root-tools-'), null);
  assert.equal(tools.total, 1);
  assert.deepEqual(
    tools.turns[0]?.tools.map((x) => x.name),
    ['Write', 'Read', 'Bash'],
  );
  assert.deepEqual(tools.turns[0]?.reply, ['ok']);
  const compacted = await page(reader, fixture('sub-sub-'), null);
  assert.deepEqual(
    compacted.turns.map((x) => [x.prompt, x.compacted]),
    [['Reply with the single word sub and nothing else', true]],
  );
});
