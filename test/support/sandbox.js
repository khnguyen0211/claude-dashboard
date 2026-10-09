// Test sandbox: a temp home (CAD_HOME), data dir and accounts.json, plus the fake `claude` first
// on PATH. Must be created BEFORE the app modules are imported (they read CAD_DATA_DIR /
// CAD_ACCOUNTS_FILE at import), so test files import the app with `await import(...)` afterwards.
// Guard: refuses to run if the sandbox could resolve to the owner's real home.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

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

export class Sandbox {
  constructor() {
    this.root = fs.mkdtempSync(path.join(os.tmpdir(), 'cad-sandbox-'));
    this.home = path.join(this.root, 'home');
    this.dataDir = path.join(this.root, 'data');
    this.accountsFile = path.join(this.root, 'accounts.json');
    this.claudeLog = path.join(this.root, 'fake-claude.log');
    if (path.resolve(this.home).toLowerCase() === path.resolve(os.homedir()).toLowerCase()) throw new Error('sandbox home is the real home');
    fs.mkdirSync(this.home, { recursive: true });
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
    const defs = [];
    let liveState = { ...liveExtra };
    for (const a of accounts) {
      const snapshot = a.snapshot === false ? undefined : { accountUuid: a.uuid, email: a.email, displayName: `Name ${a.uuid}`, organizationName: 'Org', subscriptionType: 'pro', rateLimitTier: 'default_claude_pro' };
      defs.push({ id: a.id, configDir: `~/.claude-${a.id}`, ...(a.draft ? { draft: true } : {}), ...(snapshot ? { profile: snapshot } : {}) });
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
    write(this.accountsFile, defs);
  }

  /** Empty home, data dir, accounts file and fake-claude log (keeps the folders). */
  reset() {
    for (const dir of [this.home, this.dataDir]) {
      fs.rmSync(dir, { recursive: true, force: true });
      fs.mkdirSync(dir, { recursive: true });
    }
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
    fs.rmSync(this.root, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}
