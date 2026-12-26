// In-memory ports for unit tests of SwitchAccount: a token vault that moves "who is logged in where"
// inside FakeConfigs (so AccountReader sees the moves), a journal, a machine lock and sessions.
import type { ClaudeConfigLocation } from '../../src/application/ports/claude-config-location.ts';
import type { ClaudeSession, ClaudeSessionManager } from '../../src/application/ports/claude-session-manager.ts';
import type { LockHolder, MachineLockPort } from '../../src/application/ports/machine-lock.ts';
import type { OperationJournal, OperationRecord } from '../../src/application/ports/operation-journal.ts';
import type { TokenVault } from '../../src/application/ports/token-vault.ts';
import { DomainError } from '../../src/domain/shared/domain-error.ts';
import { LIVE_DIR, type FakeConfigs } from './account-fakes.ts';

type VaultWrite = 'park' | 'bring' | 'remove';

export class FakeTokenVault implements TokenVault {
  readonly #configs: FakeConfigs;
  /** The write that throws (EPERM), to test the rollback. */
  failOn: VaultWrite | null = null;

  constructor(configs: FakeConfigs) {
    this.#configs = configs;
  }
  holdsToken(l: ClaudeConfigLocation) {
    return this.#configs.who(l.dir) !== null;
  }
  fingerprint(l: ClaudeConfigLocation) {
    const uuid = this.#configs.who(l.dir);
    return uuid && `fp-${uuid}`;
  }
  owner(l: ClaudeConfigLocation) {
    const uuid = this.#configs.who(l.dir);
    return uuid ? { accountUuid: uuid, email: `${uuid}@x.com` } : null;
  }
  stateReadable() {
    return true;
  }
  backupLiveState() {}
  liveStateBackupFile() {
    return `${LIVE_DIR}/backups/.claude.json.backup`;
  }
  snapshot() {
    const saved = this.#configs.all();
    return { restore: () => this.#configs.restore(saved) };
  }
  parkLiveToken(vault: ClaudeConfigLocation) {
    this.#write('park');
    this.#configs.logIn(vault.dir, this.#configs.who(LIVE_DIR) as string);
  }
  bringToLive(vault: ClaudeConfigLocation) {
    this.#write('bring');
    this.#configs.logIn(LIVE_DIR, this.#configs.who(vault.dir) as string);
  }
  bringProfileToLive() {}
  removeToken(l: ClaudeConfigLocation) {
    this.#write('remove');
    this.#configs.logOut(l.dir);
  }
  #write(kind: VaultWrite) {
    if (this.failOn === kind) throw Object.assign(new Error(`EPERM on ${kind}`), { code: 'EPERM' });
  }
}

export class MemoryJournal implements OperationJournal {
  readonly records = new Map<string, OperationRecord>();
  readonly completed: string[] = [];
  begin<R extends OperationRecord>(record: Omit<R, 'steps'>) {
    this.records.set(record.id, { ...record, steps: [] });
  }
  step(id: string, step: string) {
    const r = this.records.get(id);
    if (r) this.records.set(id, { ...r, steps: [...r.steps, step] });
  }
  complete(id: string) {
    this.records.delete(id);
    this.completed.push(id);
  }
  pending() {
    return [...this.records.values()];
  }
}

export class FakeLock implements MachineLockPort {
  held: LockHolder | null = null;
  acquire(purpose: string) {
    if (this.held) throw new DomainError('SWITCH_ALREADY_RUNNING', { pid: this.held.pid });
    this.held = { pid: 1, purpose };
    return { release: () => (this.held = null) };
  }
  holder() {
    return this.held;
  }
}

export const session = (pid: number): ClaudeSession => ({
  pid,
  kind: 'interactive',
  name: null,
  sessionId: null,
  cwd: `C:/p${pid}`,
  status: null,
  isAncestor: false,
  account: null,
  commandLine: 'claude',
  recognised: true,
});

/** Running sessions; `stop` removes them and notes the call in `trace`. `appears` = what starts while they are being closed. */
export class FakeSessions implements ClaudeSessionManager {
  running: ClaudeSession[];
  appears: ClaudeSession[] = [];
  unread: (string | null)[] = [];
  readonly #trace: string[];
  constructor(running: ClaudeSession[], trace: string[]) {
    this.running = running;
    this.#trace = trace;
  }
  async list() {
    return { sessions: [...this.running], unread: this.unread };
  }
  async stop(sessions: readonly ClaudeSession[]) {
    this.#trace.push(`stop ${sessions.map((s) => s.pid).join(',')}`);
    const stopped = new Set(sessions.map((s) => s.pid));
    this.running = [...this.running.filter((s) => !stopped.has(s.pid)), ...this.appears];
  }
}
