// SdkTurnBrancher + its worker with the REAL Agent SDK (plans/09 matrix T5). forkSession only reads and writes files (no
// API call, no token: checked with the network blocked, plans/09 §2.2), so this runs in `npm test`, in a temp home given
// to the worker the way claudeEnvFor gives a sandbox (CAD_HOME -> HOME / USERPROFILE): never the owner's ~/.claude.
//   - a branch after turn 0 of a real 2.1.304 transcript holds turn 0 only; the original is untouched byte for byte
//   - a point the session does not have -> TURN_BRANCH_POINT_NOT_FOUND; ids that are not UUIDs never reach the worker
//   - support: the installed version against the verified list; the worker's probe
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { TranscriptLineParser } from '../../../src/infrastructure/claude-code/conversations/transcript-line-parser.ts';
import { TranscriptTurnReader } from '../../../src/infrastructure/claude-code/conversations/transcript-turn-reader.ts';
import { SdkTurnBrancher } from '../../../src/infrastructure/claude-code/turn-branching/sdk-turn-brancher.ts';

const SOURCE = '90d4d834-44dc-42af-b5c7-1767a195e94f';
const FIXTURE = path.resolve(import.meta.dirname, '..', '..', 'fixtures', 'claude-code', '2.1.304', `root-fork-${SOURCE}.jsonl`);
const LIVE = { envConfigDir: null };

function sandboxHome(t: { after: (fn: () => void) => void }) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-branch-home-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const dir = path.join(home, '.claude', 'projects', 'C--fixture-project');
  fs.mkdirSync(dir, { recursive: true });
  const source = path.join(dir, `${SOURCE}.jsonl`);
  fs.copyFileSync(FIXTURE, source);
  const env: NodeJS.ProcessEnv = { ...process.env, CAD_HOME: home };
  delete env.CLAUDE_CONFIG_DIR;
  return { home, dir, source, env };
}

test('a branch after turn 0 holds turn 0 only, next to the original, which is untouched', async (t) => {
  const s = sandboxHome(t);
  const reader = new TranscriptTurnReader(TranscriptLineParser.load());
  const page = await reader.page(s.source, null, 20);
  assert.equal(page.total, 2);
  const before = fs.readFileSync(s.source);
  const brancher = new SdkTurnBrancher({ baseEnv: s.env });
  const made = await brancher.branch(LIVE, { sessionId: SOURCE, point: page.branchPoints[0] as string });
  assert.match(made.sessionId, /^[0-9a-f-]{36}$/);
  assert.notEqual(made.sessionId, SOURCE);
  assert.equal(made.engine, 'agent-sdk');
  const branch = path.join(s.dir, `${made.sessionId}.jsonl`);
  assert.ok(fs.existsSync(branch), 'written next to the original (same project folder)');
  const turns = await reader.page(branch, null, 20);
  assert.equal(turns.total, 1, 'turn 0 only (and the SDK title line is not taken as the leaf)');
  assert.deepEqual(fs.readFileSync(s.source), before, 'the original is not changed');
});

test('a point the session does not have, or ids that are not UUIDs, are refused', async (t) => {
  const s = sandboxHome(t);
  const brancher = new SdkTurnBrancher({ baseEnv: s.env });
  await assert.rejects(brancher.branch(LIVE, { sessionId: SOURCE, point: '00000000-0000-4000-8000-000000000000' }), {
    code: 'TURN_BRANCH_POINT_NOT_FOUND',
  });
  await assert.rejects(brancher.branch(LIVE, { sessionId: SOURCE, point: "x'; rm -rf" }), { code: 'SESSION_ID_INVALID' });
  assert.deepEqual(fs.readdirSync(s.dir), [`${SOURCE}.jsonl`], 'nothing was written');
});

test('support: verified / unverified / missing SDK; the worker probe passes with the installed SDK', async () => {
  assert.equal(new SdkTurnBrancher({ installedVersion: () => '0.3.321', verifiedVersions: ['0.3.321'] }).available().state, 'ok');
  assert.equal(new SdkTurnBrancher({ installedVersion: () => '0.4.0', verifiedVersions: ['0.3.321'] }).available().state, 'unverified');
  const missing = new SdkTurnBrancher({ installedVersion: () => null });
  assert.equal(missing.available().state, 'unavailable');
  await assert.rejects(missing.branch(LIVE, { sessionId: SOURCE, point: SOURCE }), { code: 'TURN_BRANCH_UNAVAILABLE' });
  assert.equal((await new SdkTurnBrancher().probe()).state, 'ok');
});
