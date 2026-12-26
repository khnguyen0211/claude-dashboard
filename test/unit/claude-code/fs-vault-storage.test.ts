// Vault folders on a real disk (a temp home): what is shared with ~/.claude survives the removal of a vault, only vaults are ever
// deleted, and a removal is whole or not at all (src/infrastructure/claude-code/fs-vault-storage.ts).
import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ClaudeConfigLayout } from '../../../src/infrastructure/claude-code/claude-config-layout.ts';
import { FileTokenVault } from '../../../src/infrastructure/claude-code/file-token-vault.ts';
import { FsVaultStorage } from '../../../src/infrastructure/claude-code/fs-vault-storage.ts';

type Context = { after: (fn: () => void) => void };

function setup(t: Context) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-vaults-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const layout = new ClaudeConfigLayout(home);
  const alive = new Set<number>();
  const vaults = new FsVaultStorage({ layout: () => layout, isAlive: (pid) => alive.has(pid) });
  const at = (...parts: string[]) => path.join(home, ...parts);
  const put = (file: string, text = 'x') => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  };
  return { home, layout, alive, vaults, at, put, names: () => fs.readdirSync(home).sort() };
}

test("removing a vault whose folders are links to the owner's: the shared conversations stay", (t) => {
  const s = setup(t);
  s.put(s.at('.claude', 'projects', 'C--work', 'one.jsonl'), 'a conversation');
  s.put(s.at('.claude-b', '.credentials.json'));
  fs.symlinkSync(s.at('.claude', 'projects'), s.at('.claude-b', 'projects'), 'junction');
  // Unlinked first, whatever a recursive delete does with a junction
  const real = fs.rmSync;
  const mocked = mock.method(fs, 'rmSync', (dir: string, options: fs.RmOptions) => {
    assert.equal(fs.existsSync(path.join(dir, 'projects')), false, 'no link left when the folder is deleted');
    real(dir, options);
  });
  s.vaults.delete(s.at('.claude-b'));
  mocked.mock.restore();
  assert.deepEqual(s.names(), ['.claude']);
  assert.equal(fs.readFileSync(s.at('.claude', 'projects', 'C--work', 'one.jsonl'), 'utf8'), 'a conversation');
});

test('only a vault is ever deleted or set aside: never ~/.claude, never another folder; one that is not there is nothing to do', (t) => {
  const s = setup(t);
  for (const name of ['.claude', 'Documents', '.claude-b']) s.put(s.at(name, 'file'));
  for (const name of ['.claude', 'Documents']) {
    s.vaults.delete(s.at(name));
    assert.equal(s.vaults.setAside(s.at(name)), null);
  }
  assert.equal(s.vaults.setAside(s.at('.claude-gone')), null);
  s.vaults.delete(s.at('.claude-gone'));
  assert.deepEqual(s.names(), ['.claude', '.claude-b', 'Documents']);
});

test('set aside, then put back; one that is there already is not replaced; only vaults are looked for', (t) => {
  const s = setup(t);
  s.put(s.at('.claude-b', 'token'), 'new');
  s.put(s.at('notes.removing-1', 'file'));
  const aside = s.at(`.claude-b.removing-${process.pid}`);
  assert.equal(s.vaults.setAside(s.at('.claude-b')), aside);
  assert.deepEqual(s.vaults.interrupted(), [{ dir: s.at('.claude-b'), aside }]);
  s.vaults.putBack({ dir: s.at('.claude-b'), aside });
  assert.equal(fs.readFileSync(s.at('.claude-b', 'token'), 'utf8'), 'new');

  s.put(path.join(aside, 'token'), 'old');
  s.vaults.putBack({ dir: s.at('.claude-b'), aside });
  assert.equal(fs.readFileSync(s.at('.claude-b', 'token'), 'utf8'), 'new');
  s.vaults.delete(aside);
  assert.deepEqual(s.names(), ['.claude-b', 'notes.removing-1']);
});

test('R8: a removal that is still going on in another process (signing out takes seconds) is not an interrupted one', (t) => {
  const s = setup(t);
  s.put(s.at('.claude-b.removing-77', 'token'));
  s.alive.add(77);
  assert.deepEqual(s.vaults.interrupted(), []);
  s.alive.delete(77);
  assert.equal(s.vaults.interrupted().length, 1);
});

test('a folder a program holds for a moment is waited for; held for good: VAULT_IN_USE; another error is not called that', (t) => {
  const s = setup(t);
  s.put(s.at('.claude-b', 'token'));
  const rename = fs.renameSync;
  const failing = (times: number, code: string) => {
    let left = times;
    return mock.method(fs, 'renameSync', (from: string, to: string) => {
      if (left-- > 0) throw Object.assign(new Error(code), { code });
      rename(from, to);
    });
  };
  let held = failing(2, 'EBUSY');
  assert.equal(s.vaults.setAside(s.at('.claude-b')), s.at(`.claude-b.removing-${process.pid}`));
  held.mock.restore();
  s.vaults.putBack({ dir: s.at('.claude-b'), aside: s.at(`.claude-b.removing-${process.pid}`) });
  held = failing(99, 'EPERM');
  assert.throws(() => s.vaults.setAside(s.at('.claude-b')), { code: 'VAULT_IN_USE', params: { dir: s.at('.claude-b') } });
  held.mock.restore();
  held = failing(99, 'ENOSPC');
  assert.throws(() => s.vaults.setAside(s.at('.claude-b')), { code: 'ENOSPC' });
  held.mock.restore();
  assert.deepEqual(s.names(), ['.claude-b']);
});

test('a new vault is there, and marked as having nothing to merge', (t) => {
  const s = setup(t);
  s.vaults.create(s.at('.claude-new'));
  assert.equal(s.vaults.exists(s.at('.claude-new')), true);
  assert.equal(
    (JSON.parse(fs.readFileSync(s.at('.claude-new', '.merged-into-live.json'), 'utf8')) as { createdEmpty: boolean }).createdEmpty,
    true,
  );
});

test('a copy of ~/.claude.json is kept before a switch changes it; without one there is nothing to keep', (t) => {
  const s = setup(t);
  const vault = new FileTokenVault({ live: () => s.layout.live() });
  vault.backupLiveState();
  assert.equal(fs.existsSync(vault.liveStateBackupFile()), false);
  s.put(s.at('.claude.json'), '{"projects":{}}');
  vault.backupLiveState();
  assert.equal(fs.readFileSync(vault.liveStateBackupFile(), 'utf8'), '{"projects":{}}');
});
