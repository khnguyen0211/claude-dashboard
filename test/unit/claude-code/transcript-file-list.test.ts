// Which transcript files are candidates for a project: its slug folder, sub-folders' (and, by the slug rule,
// siblings' sharing the prefix: the index sorts those out by cwd), long truncated slugs; only <uuid>.jsonl.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { listTranscripts } from '../../../src/infrastructure/claude-code/conversations/transcript-file-list.ts';

const A = '11111111-2222-4333-8444-555555555555';
const B = '21111111-2222-4333-8444-555555555555';
const C = '31111111-2222-4333-8444-555555555555';
const D = '41111111-2222-4333-8444-555555555555';

function projectsDir(t: { after: (fn: () => void) => void }, files: Record<string, string>) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-transcripts-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const [rel, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), content);
  }
  return dir;
}

test('the folder, its sub-folders and same-prefix siblings; never other folders, agent logs or parked copies', async (t) => {
  const dir = projectsDir(t, {
    [`C--work-app/${A}.jsonl`]: 'x\n',
    [`C--work-app/agent-${B}.jsonl`]: '',
    [`C--work-app/${B}.jsonl.from-acc-1`]: '',
    [`C--work-app/${A}/subagents/${C}.jsonl`]: '',
    [`c--work-app-sub/${B}.jsonl`]: '',
    [`C--work-app-old/${C}.jsonl`]: '',
    [`C--work-other/${D}.jsonl`]: '',
    [`C--work-app/memory/notes.md`]: '',
  });
  const found = await listTranscripts(dir, 'C:\\work\\app');
  assert.deepEqual(found.map((f) => f.sessionId).sort(), [A, B, C]);
  const a = found.find((f) => f.sessionId === A);
  assert.equal(a?.size, 2);
  assert.equal(a?.file, path.join(dir, 'C--work-app', `${A}.jsonl`));
});

test('a folder whose slug is over 200 characters: Claude Code cuts it and adds a hash suffix', async (t) => {
  const folder = `C:\\${'x'.repeat(220)}`;
  const slug = `C--${'x'.repeat(220)}`;
  const dir = projectsDir(t, { [`${slug.slice(0, 200)}-1a2b3c/${A}.jsonl`]: '' });
  assert.deepEqual(
    (await listTranscripts(dir, folder)).map((f) => f.sessionId),
    [A],
  );
});

test('no projects folder yet: nothing, no error', async () => {
  assert.deepEqual(await listTranscripts(path.join(os.tmpdir(), 'cad-no-such-dir-xyz'), 'C:\\work\\app'), []);
});
