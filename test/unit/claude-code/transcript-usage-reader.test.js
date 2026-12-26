import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { parseUsageLine, TranscriptUsageReader } from '../../../src/infrastructure/claude-code/transcript-usage-reader.ts';

const scanUsageEntries = (dir) => new TranscriptUsageReader().read(dir);

const line = (over = {}) => JSON.stringify({
  type: 'assistant',
  timestamp: new Date().toISOString(),
  sessionId: 's1',
  requestId: 'req_1',
  message: { id: 'msg_1', model: 'claude-opus', usage: { input_tokens: 1, output_tokens: 2, cache_creation_input_tokens: 3, cache_read_input_tokens: 4 } },
  ...over,
});

test('parses API-reported usage from an assistant log line', () => {
  const e = parseUsageLine(line());
  assert.equal(e.key, 'msg_1:req_1');
  assert.deepEqual([e.input, e.output, e.cacheWrite, e.cacheRead], [1, 2, 3, 4]);
});

test('ignores non-assistant, synthetic and malformed lines', () => {
  assert.equal(parseUsageLine(line({ type: 'user' })), null);
  assert.equal(parseUsageLine(line({ message: { id: 'x', model: '<synthetic>', usage: {} } })), null);
  assert.equal(parseUsageLine('{"usage": broken'), null);
  assert.equal(parseUsageLine('{"type":"assistant"}'), null);
});

test('dedupes the repeated lines Claude Code writes per content block (incl. subagent dirs)', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'usage-scan-'));
  try {
    const sub = path.join(dir, 'proj', 'sess', 'subagents');
    fs.mkdirSync(sub, { recursive: true });
    fs.writeFileSync(path.join(dir, 'proj', 'a.jsonl'), [line(), line(), line({ requestId: 'req_2', message: { id: 'msg_2', model: 'm', usage: { output_tokens: 5 } } })].join('\n'));
    fs.writeFileSync(path.join(sub, 'agent.jsonl'), line({ requestId: 'req_3', message: { id: 'msg_3', model: 'm', usage: { output_tokens: 7 } } }));
    const entries = await scanUsageEntries(dir);
    assert.deepEqual(entries.map((e) => e.key).sort(), ['msg_1:req_1', 'msg_2:req_2', 'msg_3:req_3']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('returns no entries for a missing projects dir', async () => {
  assert.deepEqual(await scanUsageEntries(path.join(os.tmpdir(), 'does-not-exist-' + Date.now())), []);
});

test('concurrent reads of one folder share a single run (startup warm-up + first page load)', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'usage-share-'));
  try {
    fs.mkdirSync(path.join(dir, 'proj'));
    fs.writeFileSync(path.join(dir, 'proj', 'a.jsonl'), line());
    const reader = new TranscriptUsageReader();
    const [first, second] = [reader.read(dir), reader.read(dir)];
    assert.equal(first, second, 'same promise while the first read runs');
    assert.equal((await first).length, 1);
    assert.notEqual(reader.read(dir), first, 'a later read starts a new run (cached files are not parsed again)');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('B5: U+2028 inside an answer does not cut its line in two; a line still being written waits', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'usage-ls-'));
  try {
    fs.mkdirSync(path.join(dir, 'proj'));
    const odd = (id, text) => line({ requestId: id, message: { id, model: 'm', content: [{ type: 'text', text }], usage: { output_tokens: 5 } } });
    const file = path.join(dir, 'proj', 'a.jsonl');
    fs.writeFileSync(file, [odd('m1', 'one\u2028two\u2029three\u0085four'), odd('m2', 'plain'), odd('m3', 'half').slice(0, 60)].join('\n'));
    assert.deepEqual((await scanUsageEntries(dir)).map((e) => e.key).sort(), ['m1:m1', 'm2:m2']);
    fs.appendFileSync(file, `${odd('m3', 'half').slice(60)}\n`);
    assert.equal((await scanUsageEntries(dir)).length, 3);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
