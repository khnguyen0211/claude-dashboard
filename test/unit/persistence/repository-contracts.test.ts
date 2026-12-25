// Contract tests of the app.db stores (plan 04 T0.3–T0.6; they ran on the JSON stores too until those were
// removed in T0.12), then SQLite-only behaviour: settings, audit log, a fresh install starting empty.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AccountRepository } from '../../../src/application/ports/account-repository.ts';
import type { ActivationRepository } from '../../../src/application/ports/activation-repository.ts';
import type { ProjectRegistry } from '../../../src/application/ports/project-memory.ts';
import { Account } from '../../../src/domain/account/account.ts';
import { ClaudeConfigLayout } from '../../../src/infrastructure/claude-code/claude-config-layout.ts';
import { MIGRATIONS } from '../../../src/infrastructure/persistence/sqlite/migrations.ts';
import { SqliteAccountRepository } from '../../../src/infrastructure/persistence/sqlite/sqlite-account-repository.ts';
import { SqliteActivationRepository } from '../../../src/infrastructure/persistence/sqlite/sqlite-activation-repository.ts';
import { SqliteAppSettings } from '../../../src/infrastructure/persistence/sqlite/sqlite-app-settings.ts';
import { SqliteAuditLog } from '../../../src/infrastructure/persistence/sqlite/sqlite-audit-log.ts';
import { SqliteDatabase } from '../../../src/infrastructure/persistence/sqlite/sqlite-database.ts';
import { SqliteMemoryShareRegistry } from '../../../src/infrastructure/persistence/sqlite/sqlite-memory-share-registry.ts';
import { SqliteLaunchLog } from '../../../src/infrastructure/persistence/sqlite/sqlite-launch-log.ts';
import { SqliteProjectRepository } from '../../../src/infrastructure/persistence/sqlite/sqlite-project-repository.ts';
import { Project } from '../../../src/domain/project/project.ts';

type Ctx = { after: (fn: () => void) => void };

/** A temp home + data folder; the database (if any) is closed before the folder is removed (Windows). */
function sandbox(t: Ctx) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-contract-'));
  const layout = new ClaudeConfigLayout(home);
  let db: SqliteDatabase | null = null;
  t.after(() => {
    db?.close();
    fs.rmSync(home, { recursive: true, force: true });
  });
  return {
    home,
    layout,
    dataFile: (name: string) => path.join(home, 'data', name),
    db: () => (db ??= SqliteDatabase.open(path.join(home, 'data', 'app.db'), MIGRATIONS)),
  };
}

const profile = (uuid: string) => ({
  accountUuid: uuid,
  email: `${uuid}@x.com`,
  displayName: null,
  organizationName: 'Org',
  subscriptionType: 'max',
  rateLimitTier: null,
});

const STORES = {
  sqlite: (s: ReturnType<typeof sandbox>) => ({
    accounts: () => new SqliteAccountRepository(s.db(), () => s.layout),
    activations: () => new SqliteActivationRepository(s.db()),
    registry: () => new SqliteMemoryShareRegistry(s.db()),
  }),
};

for (const [kind, stores] of Object.entries(STORES)) {
  test(`[${kind}] AccountRepository: insert order, update in place, drafts, profile, createdAt, remove`, (t) => {
    const s = sandbox(t);
    const repo: AccountRepository = stores(s).accounts();
    repo.save(
      new Account({ id: 'b', vaultDir: path.join(s.home, '.claude-b'), profile: profile('u-b'), createdAt: '2026-10-18T01:00:00.000Z' }),
    );
    repo.save(new Account({ id: 'acc-1', vaultDir: path.join(s.home, '.claude-acc-1'), draft: true }));
    repo.save(new Account({ id: 'x', vaultDir: path.join(os.tmpdir(), 'elsewhere-vault') }));
    repo.save(new Account({ id: 'b', vaultDir: path.join(s.home, '.claude-b'), profile: { ...profile('u-b'), displayName: 'B' } }));

    assert.deepEqual(
      repo.findAll().map((a) => a.id),
      ['b', 'acc-1', 'x'],
      'updating keeps the position',
    );
    const b = repo.findById('b');
    assert.deepEqual(
      [b?.vaultDir, b?.profile?.displayName, b?.profile?.organizationName, b?.draft],
      [path.join(s.home, '.claude-b'), 'B', 'Org', false],
    );
    assert.equal(b?.createdAt, null, 'the last save wins');
    assert.equal(repo.findById('acc-1')?.draft, true);
    assert.equal(repo.findById('acc-1')?.profile, null);
    assert.equal(repo.findById('x')?.vaultDir, path.join(os.tmpdir(), 'elsewhere-vault'), 'a vault outside home keeps its absolute path');

    repo.save(repo.findById('acc-1')!.withProfile(profile('u-n')).committed('2026-10-18T02:00:00.000Z'));
    assert.deepEqual([repo.findById('acc-1')?.draft, repo.findById('acc-1')?.createdAt], [false, '2026-10-18T02:00:00.000Z']);

    const other = stores(s).accounts(); // another process (the CLI) sees the same data
    other.remove('x');
    assert.equal(repo.findById('x'), null);
    assert.equal(repo.findById('nope'), null);
  });

  test(`[${kind}] ActivationRepository: record, overwrite, forget`, (t) => {
    const s = sandbox(t);
    const accounts = stores(s).accounts();
    for (const id of ['b', 'c'])
      accounts.save(new Account({ id, vaultDir: path.join(s.home, `.claude-${id}`), profile: profile(`u-${id}`) }));
    const repo: ActivationRepository = stores(s).activations();
    assert.equal(repo.get('b'), null);
    repo.record('b', { at: '2026-10-18T03:00:00.000Z', model: 'haiku', reply: 'Hi' });
    repo.record('b', { at: '2026-10-18T04:00:00.000Z', model: 'haiku', reply: 'Hello' });
    repo.record('c', { at: '2026-10-18T05:00:00.000Z', model: 'haiku', reply: 'Hey' });
    assert.deepEqual(repo.get('b'), { at: '2026-10-18T04:00:00.000Z', model: 'haiku', reply: 'Hello' });
    repo.forget('b');
    repo.forget('b');
    assert.equal(repo.get('b'), null);
    assert.equal(repo.get('c')?.reply, 'Hey');
  });

  test(`[${kind}] memory-share registry: order kept, no duplicates, remove ignores case and separators`, (t) => {
    const s = sandbox(t);
    const repo: ProjectRegistry = stores(s).registry();
    const a = path.join(s.home, 'work', 'a');
    const b = path.join(s.home, 'work', 'b');
    repo.add(a);
    repo.add(b);
    repo.add(a);
    assert.deepEqual(repo.list(), [a, b]);
    repo.remove(a.toUpperCase().replace(/\\/g, '/'));
    assert.deepEqual(repo.list(), [b]);
  });
}

test('[sqlite] a fresh install starts with no account (no legacy "a" slot)', (t) => {
  const s = sandbox(t);
  assert.deepEqual(new SqliteAccountRepository(s.db(), () => s.layout).findAll(), []);
});

test('[sqlite] vault folders are stored home-independent ("~/" form)', (t) => {
  const s = sandbox(t);
  new SqliteAccountRepository(s.db(), () => s.layout).save(new Account({ id: 'b', vaultDir: path.join(s.home, '.claude-b') }));
  assert.equal(s.db().get<{ vault_dir: string }>("SELECT vault_dir FROM accounts WHERE id = 'b'")?.vault_dir, '~/.claude-b');
});

test('[sqlite] removing an account removes its activation (foreign key cascade)', (t) => {
  const s = sandbox(t);
  const accounts = new SqliteAccountRepository(s.db(), () => s.layout);
  accounts.save(new Account({ id: 'b', vaultDir: path.join(s.home, '.claude-b') }));
  const activations = new SqliteActivationRepository(s.db());
  activations.record('b', { at: '2026-10-18T03:00:00.000Z', model: 'haiku', reply: 'Hi' });
  accounts.remove('b');
  assert.equal(activations.get('b'), null);
});

test('[sqlite] settings: defaults, saved values, invalid values refused, stale values fall back', (t) => {
  const s = sandbox(t);
  const settings = new SqliteAppSettings(s.db());
  const defaults = { terminal: 'powershell', mode: 'system', language: 'en', scenery: 'auto' }; // plans 08, 12; decisions 72-74
  assert.deepEqual(settings.all(), defaults);
  settings.set('terminal', 'windows-terminal');
  assert.deepEqual(new SqliteAppSettings(s.db()).all(), { ...defaults, terminal: 'windows-terminal' });
  assert.throws(() => settings.set('terminal', 'cmd' as never), { code: 'SETTING_INVALID', params: { key: 'terminal' } });
  s.db().run(`UPDATE app_settings SET value = '"removed-option"' WHERE key = 'terminal'`);
  assert.deepEqual(settings.all(), defaults);
});

test('[sqlite] audit log: one row per event with the account it is about; a failure never throws', (t) => {
  const s = sandbox(t);
  const audit = new SqliteAuditLog(s.db(), () => new Date('2026-10-18T06:00:00.000Z'));
  audit.record({ type: 'AccountSwitched', from: 'a', to: 'b', stoppedSessions: 2 });
  audit.record({ type: 'AccountRemoved', accountId: 'c', deletedVault: true });
  audit.record({ type: 'ProjectMemoryChanged', projectRoot: 'C:\\work\\x', enabled: true });
  const rows = s
    .db()
    .all<{ type: string; account_id: string | null; payload: string; at: string }>('SELECT * FROM audit_events ORDER BY id');
  assert.deepEqual(
    rows.map((r) => [r.type, r.account_id]),
    [
      ['AccountSwitched', 'b'],
      ['AccountRemoved', 'c'],
      ['ProjectMemoryChanged', null],
    ],
  );
  assert.deepEqual(JSON.parse(rows[0]!.payload), { type: 'AccountSwitched', from: 'a', to: 'b', stoppedSessions: 2 });
  assert.equal(rows[0]!.at, '2026-10-18T06:00:00.000Z');
  s.db().close();
  const warn = console.warn;
  console.warn = () => {};
  try {
    assert.doesNotThrow(() => audit.record({ type: 'AccountLoggedOut', accountId: 'b' }));
  } finally {
    console.warn = warn;
  }
});

test('[sqlite] projects: save / update, found by folder key, one per folder; removing keeps launch history', (t) => {
  const s = sandbox(t);
  const projects = new SqliteProjectRepository(s.db());
  const launches = new SqliteLaunchLog(s.db());
  const at = '2026-10-19T01:00:00.000Z';
  const crm = new Project({
    id: 'p-00000001',
    name: 'CRM',
    path: 'C:\\work\\crm',
    color: '#c96442',
    pinned: false,
    createdAt: at,
    updatedAt: at,
  });
  projects.save(crm);
  projects.save(crm.with({ pinned: true, name: 'CRM · web' }, '2026-10-19T02:00:00.000Z'));
  assert.deepEqual(
    projects.findAll().map((p) => [p.id, p.name, p.pinned, p.updatedAt]),
    [['p-00000001', 'CRM · web', true, '2026-10-19T02:00:00.000Z']],
  );
  assert.equal(projects.findByPathKey('c:/work/crm')?.id, 'p-00000001');
  const dup = new Project({ ...crm, id: 'p-00000002', path: 'c:/WORK/crm' });
  assert.throws(() => projects.save(dup), /UNIQUE/, 'same folder, other spelling');

  new SqliteAccountRepository(s.db(), () => s.layout).save(new Account({ id: 'a', vaultDir: path.join(s.home, '.claude-a') }));
  const sid = '11111111-2222-4333-8444-555555555555';
  launches.record({ projectId: crm.id, accountId: 'a', sessionId: sid, mode: 'new', cwd: crm.path, launchedAt: at });
  launches.record({
    projectId: crm.id,
    accountId: 'a',
    sessionId: sid,
    mode: 'continue',
    cwd: crm.path,
    launchedAt: '2026-10-19T03:00:00.000Z',
  });
  assert.equal(launches.lastByProject().get(crm.id)?.mode, 'continue');
  projects.remove(crm.id);
  assert.equal(projects.findById(crm.id), null);
  assert.deepEqual(s.db().all('SELECT project_id, mode FROM launches ORDER BY id'), [
    { project_id: null, mode: 'new' },
    { project_id: null, mode: 'continue' },
  ]);
  assert.equal(launches.lastByProject().size, 0);
});
