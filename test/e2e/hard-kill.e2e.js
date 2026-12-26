// The app's own processes, killed right before EACH change of a file they make (test/support/die-at-write.mjs), then what the owner
// does next: another start. After every single one of them: each token is in exactly one place (no copy left in a temp file
// either), ~/.claude holds one account whole, no journal stays, and the same thing can simply be done again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { checkWhole, machine, tokenPlaces } from '../support/real-processes.js';
import { readJson } from '../support/sandbox.js';

const A = { id: 'a', uuid: 'uuid-a', email: 'pnk.a@x.com', active: true };
const B = { id: 'b', uuid: 'uuid-b', email: 'pnk.b@x.com' };
const BOTH = [A.uuid, B.uuid];
const AT_ONCE = Math.max(2, Math.min(6, Math.floor(os.availableParallelism() / 3)));

/** `act` once whole, to learn which files it changes; then once per change, dying there; `after` checks each of them. */
async function dieEverywhere({ make, act, after }) {
  const whole = make();
  const log = path.join(whole.sandbox.root, 'changes.json');
  const done = await act(whole, { DIE_LOG: log });
  assert.equal(done.code, 0, done.out);
  const changes = readJson(log);
  fs.rmSync(log);
  await after(whole, 'not killed', false);
  whole.dispose();

  const queue = changes.map((change, i) => ({ change, at: i + 1 }));
  const failures = [];
  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const m = make();
      const label = `killed before #${job.at} (${job.change.replace(/\d+\.tmp|[0-9a-f-]{36}/g, '…')})`;
      try {
        const killed = await act(m, { DIE_AT: String(job.at) });
        assert.notEqual(killed.code, 0, `${label}: it died`);
        const next = await m.cli(['list']);
        assert.equal(next.code, 0, `${label}: the next start works: ${next.out}`);
        await after(m, label, true);
      } catch (err) {
        failures.push(err.message);
      } finally {
        m.dispose();
      }
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  assert.deepEqual(failures, []);
  return changes;
}

test('a switch killed before any of its writes: the next start puts everything right, and the switch can be done again', { timeout: 600_000 }, async (t) => {
  const ended = { 'uuid-a': 0, 'uuid-b': 0 };
  const toB = (m, env) => m.cli(['switch', B.email, '--yes'], env);
  const changes = await dieEverywhere({
    // Claude Code runs, and b's vault is an old one whose conversations were never merged
    make() {
      const m = machine([A, B]);
      m.sandbox.writeFile(path.join(m.sandbox.vault('b').dir, 'projects', 'C--old', 'one.jsonl'), '{"type":"user"}\n');
      return m;
    },
    act: toB,
    async after(m, label, wasKilled) {
      const active = checkWhole(m.sandbox, BOTH, label);
      if (!wasKilled) return assert.equal(active, B.uuid);
      ended[active]++;
      const again = await toB(m);
      assert.equal(again.code, 0, `${label}: switching again: ${again.out}`);
      assert.equal(checkWhole(m.sandbox, BOTH, `${label}, again`), B.uuid);
      assert.ok(fs.existsSync(path.join(m.sandbox.live.dir, 'projects', 'C--old', 'one.jsonl')), `${label}: the old conversation is there`);
    },
  });
  assert.ok(changes.length > 15 && changes.some((c) => c.includes('.credentials.json')), `the switch changes files: ${changes.length}`);
  t.diagnostic(`${changes.length} places to die: ${ended['uuid-a']} went back to a, ${ended['uuid-b']} on to b`);
});

test('removing an account, killed before any of its writes: it is all there or all gone, never half', { timeout: 600_000 }, async (t) => {
  const ended = { there: 0, gone: 0 };
  const removeB = (m, env) => m.useCase(`await app.remove.execute('b', { deleteDir: true, assertion: {} });`, env);
  const changes = await dieEverywhere({
    make: () => machine([A, B], { running: [] }),
    act: removeB,
    async after({ sandbox }, label, wasKilled) {
      const saved = sandbox.savedAccounts().some((a) => a.id === 'b');
      const left = fs.readdirSync(sandbox.home).filter((n) => n.startsWith('.claude-b'));
      const token = tokenPlaces(sandbox, BOTH);
      assert.deepEqual(token[A.uuid], ['home/.claude/.credentials.json'], `${label}: the other account is untouched`);
      assert.deepEqual([left, token[B.uuid]], saved ? [['.claude-b'], ['home/.claude-b/.credentials.json']] : [[], []], `${label}: ${saved ? 'all there' : 'all gone'}`);
      if (wasKilled) ended[saved ? 'there' : 'gone']++;
      else assert.equal(saved, false);
    },
  });
  t.diagnostic(`${changes.length} places to die: ${ended.there} times still there, ${ended.gone} times gone`);
});
