import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pickLatestConversation, projectSlug } from '../../../src/infrastructure/claude-code/claude-project-dirs.ts';

const REAL = '{"type":"user","message":{}}\n{"type":"assistant","message":{}}\n';
const STATUS_ONLY = '{"type":"system","subtype":"local_command","content":"/status"}\n{"type":"cost-state"}\n';

function setup(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'picker-'));
  const cwd = path.join(root, 'My Project');
  const dir = path.join(root, 'projects', projectSlug(cwd).toLowerCase()); // case differs on purpose
  fs.mkdirSync(dir, { recursive: true });
  let t = Date.now() / 1000 - 1000;
  for (const [name, body] of files) {
    const f = path.join(dir, name);
    fs.writeFileSync(f, body);
    fs.utimesSync(f, t, t);
    t += 10; // later entries are newer
  }
  return { root, cwd, projectsDir: path.join(root, 'projects') };
}

test('skips newer sessions that only ran local commands (/status, /usage…)', () => {
  const t = setup([['real-old.jsonl', REAL], ['real.jsonl', REAL], ['status.jsonl', STATUS_ONLY]]);
  try {
    assert.equal(pickLatestConversation(t.projectsDir, t.cwd), 'real');
  } finally {
    fs.rmSync(t.root, { recursive: true, force: true });
  }
});

test('ignores legacy agent-*.jsonl and returns null when nothing is resumable', () => {
  const t = setup([['agent-1.jsonl', REAL], ['status.jsonl', STATUS_ONLY]]);
  try {
    assert.equal(pickLatestConversation(t.projectsDir, t.cwd), null);
    assert.equal(pickLatestConversation(path.join(t.root, 'missing'), t.cwd), null);
  } finally {
    fs.rmSync(t.root, { recursive: true, force: true });
  }
});

test('slug replaces every non-alphanumeric character', () => {
  assert.equal(projectSlug('C:\\a b\\c.d').replace(/^.*?C/, 'C'), 'C--a-b-c-d');
});
