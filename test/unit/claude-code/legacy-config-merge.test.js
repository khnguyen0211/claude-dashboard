import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FsLegacyConfigMerge, mergeAccountDataIntoLive } from '../../../src/infrastructure/claude-code/legacy-config-merge.ts';
import { FsVaultStorage } from '../../../src/infrastructure/claude-code/fs-vault-storage.ts';
import { ClaudeConfigLayout } from '../../../src/infrastructure/claude-code/claude-config-layout.ts';

const put = (f, text) => {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text);
};
const read = (f) => fs.readFileSync(f, 'utf8');

function setup() {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'merge-'));
  const live = new ClaudeConfigLayout(home).live();
  const vaultDir = path.join(home, '.claude-acc-1');
  const P = 'projects/C--p';
  // live (~/.claude)
  put(path.join(live.dir, P, 'same.jsonl'), 'x\n');
  put(path.join(live.dir, P, 'grow.jsonl'), 'a\n');
  put(path.join(live.dir, P, 'fork.jsonl'), 'a\nlive\n');
  put(path.join(live.dir, P, 'memory', 'MEMORY.md'), '- [n](n.md) — note\n');
  put(path.join(live.dir, P, 'memory', 'n.md'), 'live note');
  put(path.join(live.dir, 'history.jsonl'), '{"display":"l1","timestamp":1}\n{"display":"l3","timestamp":3}\n');
  put(live.stateFile, JSON.stringify({ projects: { 'C:\\p': { hasTrustDialogAccepted: false } }, mcpServers: { a: {} } }));
  // old per-account dir
  put(path.join(vaultDir, P, 'same.jsonl'), 'x\n');
  put(path.join(vaultDir, P, 'grow.jsonl'), 'a\nb\n');
  put(path.join(vaultDir, P, 'fork.jsonl'), 'a\nvault\n');
  put(path.join(vaultDir, P, 'new.jsonl'), 'n\n');
  put(path.join(vaultDir, P, 'new', 'subagents', 's.jsonl'), 's\n');
  put(path.join(vaultDir, P, 'memory', 'MEMORY.md'), '- [n](n.md) — note\n');
  put(path.join(vaultDir, P, 'memory', 'n.md'), 'vault note');
  put(path.join(vaultDir, 'file-history', 'sid', 'f@v1'), 'v1');
  put(path.join(vaultDir, 'history.jsonl'), '{"display":"v2","timestamp":2}\n{"display":"l1","timestamp":1}\n');
  put(path.join(vaultDir, '.claude.json'), JSON.stringify({ projects: { 'c:/p': { hasTrustDialogAccepted: true }, 'C:\\q': { x: 1 } }, mcpServers: { a: { old: 1 }, b: {} } }));
  return { home, live, vaultDir, P };
}

test('merges an old account dir into ~/.claude without losing anything', () => {
  const t = setup();
  try {
    const s = mergeAccountDataIntoLive({ vaultDir: t.vaultDir, live: t.live, label: 'acc-1' });
    const L = (rel) => path.join(t.live.dir, t.P, rel);
    assert.equal(read(L('new.jsonl')), 'n\n');
    assert.equal(read(L('new/subagents/s.jsonl')), 's\n');
    assert.equal(read(L('grow.jsonl')), 'a\nb\n'); // live was a prefix -> longer copy wins
    assert.equal(read(L('fork.jsonl')), 'a\nlive\n'); // diverged -> ours kept…
    assert.equal(read(L('fork.jsonl.from-acc-1')), 'a\nvault\n'); // …theirs parked
    assert.equal(read(L('memory/n.md')), 'live note');
    assert.equal(read(L('memory/n.from-acc-1.md')), 'vault note');
    assert.equal(read(path.join(t.live.dir, 'file-history', 'sid', 'f@v1')), 'v1');
    assert.deepEqual(read(path.join(t.live.dir, 'history.jsonl')).trim().split('\n').map((l) => JSON.parse(l).display), ['l1', 'v2', 'l3']);
    const state = JSON.parse(read(t.live.stateFile));
    assert.equal(state.projects['C:\\p'].hasTrustDialogAccepted, true);
    assert.deepEqual(state.projects['C:\\q'], { x: 1 });
    assert.deepEqual(state.mcpServers, { a: {}, b: {} }); // existing server not overwritten
    assert.equal(s.parked.length, 1);

    // Idempotent: a second run changes nothing
    const again = mergeAccountDataIntoLive({ vaultDir: t.vaultDir, live: t.live, label: 'acc-1' });
    assert.equal(again.copied + again.replacedWithLonger + again.historyLines, 0);
  } finally {
    fs.rmSync(t.home, { recursive: true, force: true });
  }
});

test('never follows junctions inside the old dir (skills/hooks link back to ~/.claude)', () => {
  const t = setup();
  try {
    fs.mkdirSync(path.join(t.live.dir, 'skills'), { recursive: true });
    fs.symlinkSync(path.join(t.live.dir, 'projects'), path.join(t.vaultDir, 'paste-cache'), 'junction');
    const s = mergeAccountDataIntoLive({ vaultDir: t.vaultDir, live: t.live, label: 'acc-1' });
    assert.equal(fs.existsSync(path.join(t.live.dir, 'paste-cache')), false);
    assert.ok(s.copied > 0);
  } finally {
    try { fs.unlinkSync(path.join(t.vaultDir, 'paste-cache')); } catch { /* not created */ }
    fs.rmSync(t.home, { recursive: true, force: true });
  }
});

test('FsLegacyConfigMerge: merges each old vault once, marks it, and ignores token-only or new vaults', () => {
  const t = setup();
  try {
    const merge = new FsLegacyConfigMerge({ live: () => t.live, now: () => new Date('2026-10-10T00:00:00Z') });
    const tokenOnly = path.join(t.home, '.claude-b');
    put(path.join(tokenOnly, '.credentials.json'), '{}');
    put(path.join(tokenOnly, '.claude.json'), JSON.stringify({ oauthAccount: { accountUuid: 'u' } }));
    const fresh = path.join(t.home, '.claude-acc-2');
    new FsVaultStorage({ layout: () => new ClaudeConfigLayout(t.home) }).create(fresh); // created by the dashboard: marked, nothing to merge (B7)
    assert.deepEqual(
      [t.vaultDir, tokenOnly, fresh, path.join(t.home, '.claude-missing')].map((d) => merge.hasUnmergedData(d)),
      [true, false, false, false],
    );

    const lines = [];
    const vaults = [t.vaultDir, tokenOnly, fresh].map((vaultDir, i) => ({ accountId: `x${i}`, vaultDir, label: `x${i}` }));
    const results = merge.mergePending(vaults, (l) => lines.push(l));
    assert.deepEqual(results.map((r) => r.accountId), ['x0', 'x1'], 'the fresh vault is already marked');
    assert.equal(lines.length, 1, 'only a merge that moved something is reported');
    assert.equal(read(path.join(t.live.dir, t.P, 'new.jsonl')), 'n\n');
    assert.equal(merge.hasUnmergedData(t.vaultDir), false);
    assert.deepEqual(merge.mergePending(vaults, () => {}), [], 'never twice');
  } finally {
    fs.rmSync(t.home, { recursive: true, force: true });
  }
});
