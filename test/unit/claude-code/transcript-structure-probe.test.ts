// The transcript format check of `claude-switch doctor`: silent on what Claude Code 2.1.304 writes, a warning naming
// the unknown line types (never content) when a newer Claude Code writes something else.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkTranscriptFormat } from '../../../src/infrastructure/claude-code/conversations/transcript-structure-probe.ts';
import { describeCompatibilityIssue } from '../../../src/i18n/compatibility-messages-vi.ts';

const FIXTURES = path.resolve(import.meta.dirname, '..', '..', 'fixtures', 'claude-code', '2.1.304');

function projectsDir(t: { after: (fn: () => void) => void }) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-probe-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'C--work-app'));
  for (const name of fs.readdirSync(FIXTURES).filter((n) => n.endsWith('.jsonl')))
    fs.copyFileSync(path.join(FIXTURES, name), path.join(dir, 'C--work-app', name.slice(-42)));
  return dir;
}

test('the 2.1.304 transcripts: no warning', (t) => {
  assert.deepEqual(checkTranscriptFormat(projectsDir(t)), []);
});

test('a line type nobody knows: a warning naming the type, not the content; a half-written last line is ignored', (t) => {
  const dir = projectsDir(t);
  const file = path.join(dir, 'C--work-app', '99999999-0000-4000-8000-000000000000.jsonl');
  fs.writeFileSync(file, '{"type":"brand-new-kind","secret":"never shown"}\n{"type":"user","message":{"content":"half');
  const [issue] = checkTranscriptFormat(dir);
  assert.deepEqual(issue, { check: 'transcript-format-changed', blocking: false, subject: 'brand-new-kind' });
  assert.match(describeCompatibilityIssue(issue as NonNullable<typeof issue>), /brand-new-kind.*Tiếp tục vẫn dùng được/);
});

test("only the newest 512 KB are read: an old line type at the start of a big transcript is not today's format", (t) => {
  const dir = projectsDir(t);
  const file = path.join(dir, 'C--work-app', '99999999-0000-4000-8000-000000000000.jsonl');
  const known = `{"type":"atis-latch","pad":"${'x'.repeat(1000)}"}\n`;
  fs.writeFileSync(file, `{"type":"ancient-kind"}\n${known.repeat(600)}`);
  assert.deepEqual(checkTranscriptFormat(dir), []);
});

test('no projects folder: no warning, no error', () => {
  assert.deepEqual(checkTranscriptFormat(path.join(os.tmpdir(), 'cad-probe-none-xyz')), []);
});
