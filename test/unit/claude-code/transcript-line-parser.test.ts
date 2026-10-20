// The transcript parser against transcripts REAL Claude Code 2.1.304 wrote (test/fixtures/claude-code/2.1.304,
// made by test/real-claude/transcript-contract.real.js): every line type is known, and each scenario folds into
// what the owner saw in Claude Code. A new Claude Code version = new fixtures + this test against them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { conversationTitle, isListed } from '../../../src/domain/conversation/conversation-rules.ts';
import { emptySummary } from '../../../src/domain/conversation/conversation-summary.ts';
import { foldFacts } from '../../../src/domain/conversation/fold-facts.ts';
import type { TranscriptFact } from '../../../src/domain/conversation/transcript-fact.ts';
import { FsTranscriptStore } from '../../../src/infrastructure/claude-code/conversations/fs-transcript-store.ts';
import { sessionOrigin } from '../../../src/infrastructure/claude-code/conversations/session-origin.ts';
import { TranscriptLineParser } from '../../../src/infrastructure/claude-code/conversations/transcript-line-parser.ts';

const FIXTURES = path.resolve(import.meta.dirname, '..', '..', 'fixtures', 'claude-code', '2.1.304');
const parser = TranscriptLineParser.load();
const store = new FsTranscriptStore(() => FIXTURES, parser);
const fixture = (scenario: string) => {
  const name = fs.readdirSync(FIXTURES).find((n) => n.includes(`-${scenario}-`));
  assert.ok(name, `fixture ${scenario}`);
  return path.join(FIXTURES, name);
};
const sid = (file: string) => path.basename(file, '.jsonl').slice(-36);

async function summarize(scenario: string) {
  const file = fixture(scenario);
  const read = await store.read(file, 0);
  return { read, summary: foldFacts(emptySummary(sid(file)), read.facts) };
}
const kinds = (facts: readonly TranscriptFact[], kind: TranscriptFact['kind']) => facts.filter((f) => f.kind === kind);

test('every line of every 2.1.304 fixture is a known shape (nothing counts as a format change)', () => {
  for (const name of fs.readdirSync(FIXTURES).filter((n) => n.endsWith('.jsonl'))) {
    for (const line of fs.readFileSync(path.join(FIXTURES, name), 'utf8').split('\n').filter(Boolean)) {
      assert.notEqual(parser.parse(line).shape, 'unknown', `${name}: ${line.slice(0, 80)}`);
    }
  }
});

test('a typed prompt with Write / Read / Bash: one prompt, replies, tools with a file name (never a command), /rename title', async () => {
  const { read, summary } = await summarize('tools');
  assert.equal(read.readable, true);
  assert.equal(summary.prompts, 1);
  assert.match(summary.firstPrompt ?? '', /^Use the Write tool to create notes\.txt/);
  assert.equal(summary.hasReply, true);
  assert.equal(summary.startedFrom, 'terminal');
  assert.equal(summary.homeCwd, 'C:\\fixture\\project');
  assert.equal(summary.customTitle, 'fixture-renamed');
  assert.ok(summary.aiTitle);
  assert.equal(conversationTitle(summary), 'fixture-renamed');
  assert.ok(summary.tokens.output > 0 && summary.models.length > 0);
  const tools = kinds(read.facts, 'tool').map((f) => (f.kind === 'tool' ? `${f.name}:${f.brief}` : ''));
  assert.deepEqual(tools, ['Write:notes.txt', 'Read:notes.txt', 'Bash:null']);
  assert.deepEqual(kinds(read.facts, 'command'), [], '/rename is written as a system line, not a user line');
});

test('`claude -p` writes entrypoint sdk-cli = a script: left out like /resume does', async () => {
  const { summary } = await summarize('print');
  assert.equal(summary.startedFrom, 'script');
  assert.equal(summary.prompts, 1);
  assert.equal(isListed(summary), false);
});

test('/compact: one compaction, the summary Claude Code writes is not a prompt, "/compact" is a command', async () => {
  const { read, summary } = await summarize('sub');
  assert.equal(kinds(read.facts, 'compact').length, 1);
  assert.equal(summary.prompts, 1);
  assert.equal(summary.lastPrompt, 'Reply with the single word sub and nothing else');
  assert.ok(kinds(read.facts, 'command').every((f) => f.kind === 'command' && f.name === '/compact'));
});

test('/clear starts another file that opens with the command: no prompt, no reply, the name carried over', async () => {
  const cleared = fs.readdirSync(FIXTURES).find((n) => n.startsWith('root-extra-dc5dfd39'));
  assert.ok(cleared);
  const read = await store.read(path.join(FIXTURES, cleared), 0);
  const summary = foldFacts(emptySummary('x'), read.facts);
  assert.equal(summary.firstCommand, '/clear');
  assert.equal(summary.prompts, 0);
  assert.equal(summary.hasReply, false);
  assert.equal(summary.customTitle, 'fixture-renamed');
});

test('/cd: the file moved to the sub-folder storage and its home follows (the first cwd was the old folder)', async () => {
  const { summary } = await summarize('move');
  assert.equal(summary.homeCwd, 'C:\\fixture\\project\\sub');
  assert.match(fixture('move'), /[\\/]sub-move-/);
});

test('fork with --fork-session --session-id: the file has the id we chose and the copied history', async () => {
  const file = fixture('fork');
  const { summary } = await summarize('fork');
  assert.equal(sid(file), '90d4d834-44dc-42af-b5c7-1767a195e94f');
  assert.equal(summary.prompts, 2, 'the copied first prompt + the one sent in the fork');
  assert.equal(summary.lastPrompt, 'Reply with the single word forked and nothing else');
});

test('reading from the middle = the rest of the file (incremental reads add up to one read)', async () => {
  const file = fixture('tools');
  const whole = await store.read(file, 0);
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  const cut = Buffer.byteLength(lines.slice(0, 20).join('\n') + '\n');
  const head = lines.slice(0, 20).flatMap((l) => (l ? parser.parse(l).facts : []));
  const rest = await store.read(file, cut);
  assert.deepEqual(foldFacts(foldFacts(emptySummary('x'), head), rest.facts), foldFacts(emptySummary('x'), whole.facts));
});

test('Claude Code entrypoints become the dashboard origins; only the ACL knows the raw values', () => {
  assert.deepEqual(['cli', 'sdk-cli', 'sdk-ts', 'claude-vscode', 'claude-desktop', 'something-new', undefined].map(sessionOrigin), [
    'terminal',
    'script',
    'script',
    'vscode',
    'desktop',
    'other',
    null,
  ]);
});

test('a line of an unknown type or broken JSON is unknown; a known one Claude Code adds is just ignored', () => {
  assert.equal(parser.parse('{"type":"brand-new-kind"}').shape, 'unknown');
  assert.equal(parser.parse('{"type":"user"').shape, 'unknown');
  assert.equal(parser.parse('{"type":"atis-latch"}').shape, 'other');
  const task = '{"type":"user","origin":{"kind":"task-notification"},"message":{"content":"done"}}';
  assert.deepEqual(parser.parse(task).facts, []);
  const interrupted = '{"type":"user","message":{"content":[{"type":"text","text":"[Request interrupted by user]"}]}}';
  assert.deepEqual(parser.parse(interrupted).facts, []);
});
