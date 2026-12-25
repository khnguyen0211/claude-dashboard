// An account's own config folder shares the owner's setup with ~/.claude (plans/16 §4, row 6), on real folders and real
// junctions in a temp home: what is linked, imported, copied; that a second run changes nothing; that nothing is lost and
// the token and the profile are never touched.
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  FsAccountWorkspaces,
  loadSharedConfigEntries,
} from '../../../src/infrastructure/claude-code/account-workspace/fs-account-workspaces.ts';
import { ClaudeConfigLayout } from '../../../src/infrastructure/claude-code/claude-config-layout.ts';
import { FsVaultStorage } from '../../../src/infrastructure/claude-code/fs-vault-storage.ts';

const TOKEN = '{"claudeAiOauth":{"accessToken":"at-b","refreshToken":"rt-b"}}';
const PROFILE = { accountUuid: 'u-b', emailAddress: 'b@example.com' };

function setup(t: TestContext) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-workspace-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  const layout = new ClaudeConfigLayout(home);
  const live = layout.live();
  const vault = layout.vault(layout.defaultVaultDir('b'));
  const write = (file: string, data: unknown) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, typeof data === 'string' ? data : JSON.stringify(data));
  };
  const read = (...p: string[]) => fs.readFileSync(path.join(...p), 'utf8');
  write(path.join(live.dir, 'CLAUDE.md'), 'My rules');
  write(path.join(live.dir, 'settings.json'), { model: 'opus' });
  write(path.join(live.dir, 'skills', 'mine', 'SKILL.md'), 'skill');
  write(path.join(live.dir, 'projects', 'C--work', 's-live.jsonl'), 'live conversation');
  write(live.stateFile, {
    oauthAccount: { accountUuid: 'u-a' },
    mcpServers: { jira: { command: 'jira' } },
    projects: {
      'C:/work': { hasTrustDialogAccepted: true, mcpServers: { local: {} }, lastCost: 3 },
      'C:/new': { hasTrustDialogAccepted: false },
    },
  });
  write(vault.credentialsFile, TOKEN);
  write(vault.stateFile, { oauthAccount: PROFILE, hasCompletedOnboarding: true });
  const workspaces = new FsAccountWorkspaces({ live: () => live });
  /** Every entry of the account's folder with its content (links by target), to compare two runs. */
  const picture = () =>
    fs.readdirSync(vault.dir).map((n) => {
      const file = path.join(vault.dir, n);
      const stat = fs.lstatSync(file);
      return [n, stat.isSymbolicLink() ? fs.readlinkSync(file) : stat.isFile() ? `${stat.mtimeMs} ${read(file)}` : 'folder'];
    });
  return { home, live, vault, write, read, picture, prepare: () => workspaces.prepare(vault, 'b'), layout };
}

test('an empty folder: conversations, skills, instructions, settings, trust and MCP of ~/.claude; token and profile stay', (t) => {
  const s = setup(t);
  s.prepare();
  assert.equal(s.read(s.vault.dir, 'projects', 'C--work', 's-live.jsonl'), 'live conversation');
  assert.equal(s.read(s.vault.dir, 'skills', 'mine', 'SKILL.md'), 'skill');
  assert.equal(s.read(s.vault.dir, 'CLAUDE.md'), '@~/.claude/CLAUDE.md\n');
  assert.deepEqual(JSON.parse(s.read(s.vault.dir, 'settings.json')), { model: 'opus' });
  const state = JSON.parse(s.read(s.vault.stateFile));
  assert.deepEqual(state.oauthAccount, PROFILE);
  assert.deepEqual(state.mcpServers, { jira: { command: 'jira' } });
  assert.deepEqual(
    state.projects['C:/work'],
    { mcpServers: { local: {} }, hasTrustDialogAccepted: true },
    'figures of the other account stay out',
  );
  assert.equal(s.read(s.vault.credentialsFile), TOKEN);

  fs.writeFileSync(path.join(s.vault.dir, 'projects', 'C--work', 's-new.jsonl'), 'written by account b');
  assert.equal(s.read(s.live.dir, 'projects', 'C--work', 's-new.jsonl'), 'written by account b', 'one place for conversations');
});

test("a second run changes nothing; a changed setting of ~/.claude follows; trust given in the account's own terminal stays", (t) => {
  const s = setup(t);
  s.prepare();
  const first = s.picture();
  s.prepare();
  assert.deepEqual(s.picture(), first);

  const state = JSON.parse(s.read(s.vault.stateFile));
  state.projects['C:/new'].hasTrustDialogAccepted = true;
  s.write(s.vault.stateFile, state);
  s.write(path.join(s.live.dir, 'settings.json'), { model: 'sonnet' });
  s.prepare();
  assert.deepEqual(JSON.parse(s.read(s.vault.dir, 'settings.json')), { model: 'sonnet' });
  assert.equal(JSON.parse(s.read(s.vault.stateFile)).projects['C:/new'].hasTrustDialogAccepted, true);
});

test('what the folder already had: conversations are merged into ~/.claude, the rest is kept under another name', (t) => {
  const s = setup(t);
  s.write(path.join(s.vault.dir, 'projects', 'C--other', 's-old.jsonl'), 'old conversation of b');
  s.write(path.join(s.vault.dir, 'skills', 'own', 'SKILL.md'), 'skill of b');
  s.write(path.join(s.vault.dir, 'CLAUDE.md'), 'rules of b');
  s.write(path.join(s.vault.dir, 'settings.json'), { model: 'haiku' });
  fs.mkdirSync(path.join(s.vault.dir, 'plugins', 'cache'), { recursive: true }); // folders only: nothing to keep
  s.prepare();
  assert.equal(s.read(s.live.dir, 'projects', 'C--other', 's-old.jsonl'), 'old conversation of b');
  assert.equal(s.read(s.vault.dir, 'projects.before-sharing', 'C--other', 's-old.jsonl'), 'old conversation of b');
  assert.equal(s.read(s.vault.dir, 'skills.before-sharing', 'own', 'SKILL.md'), 'skill of b');
  assert.equal(fs.existsSync(path.join(s.live.dir, 'skills', 'own')), false, "the owner's skills are not changed");
  assert.equal(s.read(s.vault.dir, 'CLAUDE.md.before-sharing'), 'rules of b');
  assert.deepEqual(JSON.parse(s.read(s.vault.dir, 'settings.json.before-sharing')), { model: 'haiku' });
  assert.equal(fs.existsSync(path.join(s.vault.dir, 'plugins.before-sharing')), false);
});

test('a link to somewhere else is corrected without touching what it pointed to', (t) => {
  const s = setup(t);
  const elsewhere = path.join(s.home, 'elsewhere');
  s.write(path.join(elsewhere, 'keep.md'), 'keep');
  fs.symlinkSync(elsewhere, path.join(s.vault.dir, 'skills'), 'junction');
  s.prepare();
  assert.equal(s.read(s.vault.dir, 'skills', 'mine', 'SKILL.md'), 'skill');
  assert.equal(s.read(elsewhere, 'keep.md'), 'keep');
});

test('the state file of ~/.claude cannot be read right now: the account keeps its own; its own unreadable: refused', (t) => {
  const s = setup(t);
  s.write(s.live.stateFile, '{"half');
  s.prepare();
  assert.deepEqual(JSON.parse(s.read(s.vault.stateFile)), { oauthAccount: PROFILE, hasCompletedOnboarding: true });
  s.write(s.live.stateFile, {});
  s.write(s.vault.stateFile, '{"half');
  assert.throws(() => s.prepare(), { code: 'STATE_FILE_UNREADABLE' });
});

test("removing the account's folder afterwards never follows a link into ~/.claude", (t) => {
  const s = setup(t);
  s.prepare();
  new FsVaultStorage({ layout: () => s.layout }).delete(s.vault.dir);
  assert.equal(fs.existsSync(s.vault.dir), false);
  assert.equal(s.read(s.live.dir, 'projects', 'C--work', 's-live.jsonl'), 'live conversation');
  assert.equal(s.read(s.live.dir, 'skills', 'mine', 'SKILL.md'), 'skill');
});

test('the list never shares what must be one per account', () => {
  const { links, copies } = loadSharedConfigEntries();
  const names = [...links.map((l) => l.name), ...copies];
  for (const own of ['.credentials.json', '.claude.json', 'sessions', 'daemon', 'jobs', 'cache', 'backups'])
    assert.ok(!names.includes(own), own);
});
