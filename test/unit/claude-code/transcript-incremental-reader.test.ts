// Reading a transcript that Claude Code is still appending to: only complete lines, never a line half
// written, a read resumes exactly where the last one stopped, UTF-8 characters cut by a chunk survive.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readCompleteLines } from '../../../src/infrastructure/claude-code/conversations/transcript-incremental-reader.ts';

function tempFile(t: { after: (fn: () => void) => void }, content: string | Buffer) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-reader-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 't.jsonl');
  fs.writeFileSync(file, content);
  return file;
}

async function read(file: string, from: number) {
  const lines: string[] = [];
  const end = await readCompleteLines(file, from, (l) => lines.push(l));
  return { lines, end };
}

test('complete lines only; the half-written last line waits; the next read resumes there', async (t) => {
  const file = tempFile(t, '{"a":1}\n{"b":2}\n{"c":');
  const first = await read(file, 0);
  assert.deepEqual(first.lines, ['{"a":1}', '{"b":2}']);
  assert.equal(first.end, Buffer.byteLength('{"a":1}\n{"b":2}\n'));
  fs.appendFileSync(file, '3}\n{"d":4}\n');
  const second = await read(file, first.end);
  assert.deepEqual(second.lines, ['{"c":3}', '{"d":4}']);
  assert.equal(second.end, fs.statSync(file).size);
  assert.deepEqual(await read(file, second.end), { lines: [], end: second.end });
});

test('multi-byte characters across the 256 KB chunk boundary; empty lines skipped', async (t) => {
  const filler = 'x'.repeat(256 * 1024 - 3);
  const content = `${filler}đăng nhập 😀\n\n{"v":"tiếng Việt"}\n`;
  const { lines, end } = await read(tempFile(t, content), 0);
  assert.deepEqual(lines, [`${filler}đăng nhập 😀`, '{"v":"tiếng Việt"}']);
  assert.equal(end, Buffer.byteLength(content));
});

test('a file of several MB: every line, in order, and it yields to the event loop while reading', async (t) => {
  const line = `{"n":"${'y'.repeat(1000)}"}`;
  const file = tempFile(t, `${line}\n`.repeat(6000));
  let ticks = 0;
  const timer = setInterval(() => ticks++, 0);
  const { lines } = await read(file, 0);
  clearInterval(timer);
  assert.equal(lines.length, 6000);
  assert.ok(ticks > 0, 'other work ran while the file was read');
});
