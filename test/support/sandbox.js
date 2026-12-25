// Test sandbox: a temp home (CAD_HOME), data dir (app.db) and legacy accounts.json path, plus the fake
// `claude` first on PATH. Accounts are seeded straight into app.db through the app's own repository; the
// server under test keeps the same file open (WAL), so reset() empties the tables instead of deleting it.
// Must be created BEFORE the app modules are imported (they read CAD_DATA_DIR /
// CAD_ACCOUNTS_FILE at import), so test files import the app with `await import(...)` afterwards.
// Guard: refuses to run if the sandbox could resolve to the owner's real home.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Account } from '../../src/domain/account/account.ts';
import { ClaudeConfigLayout } from '../../src/infrastructure/claude-code/claude-config-layout.ts';
import { MIGRATIONS } from '../../src/infrastructure/persistence/sqlite/migrations.ts';
import { SqliteAccountRepository } from '../../src/infrastructure/persistence/sqlite/sqlite-account-repository.ts';
import { SqliteAppSettings } from '../../src/infrastructure/persistence/sqlite/sqlite-app-settings.ts';
import { SqliteDatabase } from '../../src/infrastructure/persistence/sqlite/sqlite-database.ts';

const HELD = new Set(['EPERM', 'EBUSY', 'ENOTEMPTY']);

/**
 * Deletes a folder that the previous scenario's background work may still hold for a moment on Windows (a `git
 * check-ignore` the Source tab started, the conversation indexer reading a transcript): retried for up to 5 s, only
 * for "held" errors; anything else, or still held after that, fails the test.
 */
function removeHeldDir(dir) {
  for (let attempt = 0; ; attempt++) {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
      return;
    } catch (err) {
      if (!HELD.has(err.code) || attempt >= 50) throw err;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
    }
  }
}

const SUPPORT_DIR = path.dirname(fileURLToPath(import.meta.url));
export const FAKE_CLAUDE_BIN = path.join(SUPPORT_DIR, 'fake-claude-bin');
export const APP_ROOT = path.resolve(SUPPORT_DIR, '..', '..');

const write = (file, data) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, typeof data === 'string' ? data : JSON.stringify(data, null, 2));
};
export const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

export const creds = (uuid) => ({ claudeAiOauth: { accessToken: `at-${uuid}`, refreshToken: `rt-${uuid}`, subscriptionType: 'pro', rateLimitTier: 'default_claude_pro' } });
export const oauthAccount = (uuid, email) => ({ accountUuid: uuid, emailAddress: email, displayName: `Name ${uuid}`, organizationName: 'Org' });

const DB_FILES = new Set(['app.db', 'app.db-wal', 'app.db-shm']);

export class Sandbox {
  #db = null;

  constructor() {
    this.root = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-sandbox-'));
    this.home = path.join(this.root, 'home');
    this.dataDir = path.join(this.root, 'data');
    this.accountsFile = path.join(this.root, 'accounts.json');
    this.claudeLog = path.join(this.root, 'fake-claude.log');
    if (path.resolve(this.home).toLowerCase() === path.resolve(os.homedir()).toLowerCase()) throw new Error('sandbox home is the real home');
    fs.mkdirSync(this.home, { recursive: true });
  }

  /** This sandbox's app.db (the same file the app under test uses). */
  db() {
    this.#db ??= SqliteDatabase.open(path.join(this.dataDir, 'app.db'), MIGRATIONS);
    return this.#db;
  }

  /** The app's account repository on this sandbox. */
  accounts() {
    return new SqliteAccountRepository(this.db(), () => new ClaudeConfigLayout(this.home));
  }

  /** Saved accounts (drafts included) as the app stores them, in stored order. */
  savedAccounts() {
    return this.accounts().findAll();
  }

  /** Env for the app (in this process or a child): sandbox paths + fake claude first on PATH. */
  env(base = process.env) {
    const pathKey = Object.keys(base).find((k) => k.toUpperCase() === 'PATH') || 'PATH';
    return {
      ...base,
      CAD_HOME: this.home,
      CAD_DATA_DIR: this.dataDir,
      CAD_ACCOUNTS_FILE: this.accountsFile,
      FAKE_CLAUDE_SANDBOX: this.home,
      FAKE_CLAUDE_LOG: this.claudeLog,
      [pathKey]: `${FAKE_CLAUDE_BIN}${path.delimiter}${base[pathKey] || ''}`,
    };
  }

  /** Point this process at the sandbox (call before importing app modules). */
  activate() {
    Object.assign(process.env, this.env());
    return this;
  }

  get live() {
    return { dir: path.join(this.home, '.claude'), stateFile: path.join(this.home, '.claude.json'), credentialsFile: path.join(this.home, '.claude', '.credentials.json') };
  }

  vault(id) {
    const dir = path.join(this.home, `.claude-${id}`);
    return { dir, credentialsFile: path.join(dir, '.credentials.json'), stateFile: path.join(dir, '.claude.json') };
  }

  /**
   * Accounts on this machine. Each: { id, uuid, email, active?, loggedIn? (default true), draft?, snapshot? }.
   * Active: token + profile in ~/.claude. Others: token + profile in their vault (when logged in).
   */
  seed(accounts, { liveExtra = {} } = {}) {
    this.reset();
    const repo = this.accounts();
    let liveState = { ...liveExtra };
    for (const a of accounts) {
      const snapshot = a.snapshot === false ? undefined : { accountUuid: a.uuid, email: a.email, displayName: `Name ${a.uuid}`, organizationName: 'Org', subscriptionType: 'pro', rateLimitTier: 'default_claude_pro' };
      repo.save(new Account({ id: a.id, vaultDir: this.vault(a.id).dir, draft: Boolean(a.draft), profile: snapshot ?? null }));
      const loggedIn = a.loggedIn !== false;
      if (a.active) {
        if (loggedIn) write(this.live.credentialsFile, creds(a.uuid));
        liveState = { ...liveState, oauthAccount: oauthAccount(a.uuid, a.email) };
      } else if (a.uuid) {
        const v = this.vault(a.id);
        if (loggedIn) write(v.credentialsFile, creds(a.loginAs || a.uuid));
        write(v.stateFile, { oauthAccount: oauthAccount(a.loginAs || a.uuid, a.loginEmail || a.email), hasCompletedOnboarding: true });
      }
    }
    write(this.live.stateFile, liveState);
  }

  /** Empty home, data dir (app.db: every table emptied, the open file kept), legacy files, fake-claude log. */
  reset() {
    removeHeldDir(this.home);
    fs.mkdirSync(this.home, { recursive: true });
    fs.mkdirSync(this.dataDir, { recursive: true });
    for (const name of fs.readdirSync(this.dataDir)) {
      if (!DB_FILES.has(name)) fs.rmSync(path.join(this.dataDir, name), { recursive: true, force: true });
    }
    const db = this.db();
    db.run('PRAGMA foreign_keys = OFF');
    const tables = db.all("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'");
    for (const { name } of tables) db.run(`DELETE FROM "${name}"`);
    db.run('PRAGMA foreign_keys = ON');
    // `npm run test:ui:console` (plan 08): the run's UI survives every reset, as the owner's choice would
    // The scenarios read Vietnamese; the default (English) has its own: test/characterization/languages.test.js, test/ui/admin-english.ui.js
    if (process.env.CAD_LANGUAGE !== 'default') new SqliteAppSettings(db).set('language', process.env.CAD_LANGUAGE ?? 'vi');
    if (process.env.CAD_UI_THEME) new SqliteAppSettings(db).set('ui', process.env.CAD_UI_THEME);
    fs.rmSync(this.accountsFile, { force: true });
    fs.rmSync(this.claudeLog, { force: true });
  }

  /** Calls the fake claude received: [{ args, configDir, home }]. */
  claudeCalls() {
    if (!fs.existsSync(this.claudeLog)) return [];
    return fs.readFileSync(this.claudeLog, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  }

  writeFile(file, data) {
    write(file, data);
  }

  dispose() {
    this.#db?.close();
    fs.rmSync(this.root, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}
