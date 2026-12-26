// Opt-in (`npm run test:real-claude`): how REAL Claude Code writes conversation transcripts, the facts the
// conversation index relies on (plans/05-conversations-implementation.md §2.3, K1–K14). Plays the
// scenarios of transcript-scenarios.js in a throwaway folder (Haiku, a few cents, several console windows
// open and close), prints what Claude wrote, asserts it. CAD_WRITE_FIXTURES=1 also saves the transcripts,
// with the throwaway paths and the user name replaced, to test/fixtures/claude-code/<version>/.
// Only the throwaway folder's transcript folders are removed; other sessions are never touched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ClaudeCliRunner } from '../../src/infrastructure/claude-code/claude-cli-runner.ts';
import { currentLayout } from '../../src/infrastructure/claude-code/claude-config-layout.ts';
import { projectDirsFor, projectSlug } from '../../src/infrastructure/claude-code/claude-project-dirs.ts';
import { sanitizeTranscript } from './fixture-sanitizer.js';
import { SKIP_UNLESS_WINDOWS as SKIP, removeDir, renewTokenFirst } from './real-claude-helpers.js';
import { readLines, transcriptsOf } from './interactive-claude-window.js';
import { createScenarios, removeTranscriptDirs } from './transcript-scenarios.js';

if (process.platform === 'win32') await renewTokenFirst(); // these tests kill the Claude Code they open

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MARK = 'cad-transcript-fixture';
const ORDER = ['tools', 'rename', 'noReply', 'subfolder', 'print', 'fork', 'compact', 'clear', 'branch', 'move', 'background'];

/** Structure only (types, keys, links between sessions): what the parser needs, no conversation text. */
function shapeOf(file, knownIds) {
  const lines = readLines(file);
  const sid = path.basename(file, '.jsonl');
  const json = fs.readFileSync(file, 'utf8');
  return {
    sid,
    folder: path.basename(path.dirname(file)).endsWith('-sub') ? 'sub' : 'root',
    lines: lines.length,
    types: [...new Set(lines.map((l) => l.type + (l.subtype ? `:${l.subtype}` : '')))],
    entrypoints: [...new Set(lines.map((l) => l.entrypoint).filter(Boolean))],
    cwds: [...new Set(lines.map((l) => l.cwd).filter(Boolean))].length,
    sessionIdsInside: [...new Set(lines.map((l) => l.sessionId).filter(Boolean))].map((s) => (s === sid ? 'self' : s)),
    mentions: knownIds.filter((k) => k !== sid && json.includes(k)),
    userFlags: [...new Set(lines.filter((l) => l.type === 'user').flatMap((l) => Object.keys(l).filter((k) => /^(is|origin|promptSource|toolUseResult|logical)/.test(k))))],
    nullParents: lines.filter((l) => l.uuid && !l.parentUuid).map((l) => `${l.type}${l.subtype ? `:${l.subtype}` : ''}${l.logicalParentUuid ? ' (logicalParentUuid)' : ''}`),
  };
}

function writeFixtures(files, { version, root, s }) {
  const out = path.join(HERE, '..', 'fixtures', 'claude-code', version);
  fs.mkdirSync(out, { recursive: true });
  const names = new Map(Object.entries(s).filter(([, v]) => typeof v === 'string').map(([k, v]) => [v, k]));
  const replacements = [
    [root, 'C:\\fixture\\project'],
    [projectSlug(root), 'C--fixture-project'],
    [path.resolve(HERE, '..', '..', '..'), 'C:\\fixture\\work'],
    [os.homedir(), 'C:\\Users\\owner'],
    [projectSlug(os.homedir()), 'C--Users-owner'],
    [os.userInfo().username, 'owner'],
  ];
  for (const file of files) {
    const sid = path.basename(file, '.jsonl');
    const folder = path.basename(path.dirname(file)).endsWith('-sub') ? 'sub' : 'root';
    fs.writeFileSync(path.join(out, `${folder}-${names.get(sid) ?? 'extra'}-${sid}.jsonl`), sanitizeTranscript(fs.readFileSync(file, 'utf8'), replacements));
  }
  return out;
}

/** The answers plans/05 §2.3 relies on (2.1.304); a new Claude Code version that changes one fails here. */
function assertContract(s, files) {
  const shapes = new Map(files.map((f) => [path.basename(f, '.jsonl'), shapeOf(f, [])]));
  assert.equal(s.renameNewFiles, 0, 'K10: --resume writes on in the same file');
  assert.deepEqual(shapes.get(s.tools)?.entrypoints, ['cli'], 'K9: an interactive session is "cli"');
  assert.deepEqual(shapes.get(s.print)?.entrypoints, ['sdk-cli'], 'K9: claude -p is "sdk-cli"');
  assert.deepEqual(s.forkFiles, [s.fork], 'K6: --fork-session --session-id writes the chosen id');
  assert.equal(s.clearFiles?.length, 1, 'K12: /clear starts another file');
  assert.equal(s.branchFiles?.length, 1, '/branch starts another file');
  assert.equal(s.moveInSub && !s.moveInRoot, true, 'K13: /cd moves the file');
  assert.ok(shapes.get(s.move)?.types.includes('relocated'), 'K13: a "relocated" line marks the move');
  assert.ok(shapes.get(s.sub)?.nullParents.some((p) => p.includes('compact_boundary (logicalParentUuid)')), 'K4: compaction links back');
  assert.equal(s.bgKind, 'background', 'K14: claude agents --json reports background sessions');
  assert.notEqual(s.bgResume?.code, 0, 'K14: resuming a running background session with our flags is refused');
}

test('transcripts: what real Claude Code writes for each scenario (K1–K14)', { skip: SKIP, timeout: 30 * 60_000 }, async (t) => {
  // A trusted folder (else Claude Code stops at the trust dialog) OUTSIDE this repo: inside it, the repo's
  // CLAUDE.md import of AGENTS.md is "external" to the working dir and Claude Code stops to ask about it
  const parent = path.join(HERE, '..', '..', '..', '.tmp-cad-transcript-fixtures');
  fs.mkdirSync(parent, { recursive: true });
  const root = fs.mkdtempSync(path.join(parent, `${MARK}-`));
  const sub = path.join(root, 'sub');
  fs.mkdirSync(sub);
  const version = (await new ClaudeCliRunner().run({ envConfigDir: null }, ['--version'], { timeoutMs: 30_000, mayRefreshToken: false })).stdout.trim().split(/\s/)[0];
  const s = {};
  const scenarios = createScenarios({ root, sub, id: () => globalThis.crypto.randomUUID(), marker: `${MARK}-${process.pid}` });
  try {
    for (const name of ORDER) {
      try {
        await scenarios[name](s);
        t.diagnostic(`scenario ${name}: done`);
      } catch (error) {
        t.diagnostic(`scenario ${name}: FAILED ${error.message}`);
      }
    }
    const files = [...transcriptsOf(root), ...transcriptsOf(sub)];
    const ids = files.map((f) => path.basename(f, '.jsonl'));
    t.diagnostic(`claude ${version}; scenario facts ${JSON.stringify(s)}`);
    for (const file of files) t.diagnostic(JSON.stringify(shapeOf(file, ids)));
    if (process.env.CAD_WRITE_FIXTURES === '1') t.diagnostic(`fixtures written to ${writeFixtures(files, { version, root, s })}`);
    assertContract(s, files);
  } finally {
    const projectsDir = currentLayout().live().projectsDir;
    removeTranscriptDirs([...projectDirsFor(projectsDir, root), ...projectDirsFor(projectsDir, sub)], MARK);
    removeDir(root);
  }
});
