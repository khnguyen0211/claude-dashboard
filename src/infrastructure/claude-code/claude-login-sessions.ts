// Runs the official `claude auth login` / `claude auth logout` for an account in the background.
// The CLI opens the browser itself; if its local callback fails, the user pastes the code, which is
// forwarded to the process stdin. Login is only for accounts that are NOT active: it writes the token
// into the account's vault. A re-login must end on the same Claude account (`protectVault`).
import type { ChildProcess } from 'node:child_process';
import { DomainError } from '../../domain/shared/domain-error.ts';
import { formatErrorForConsole } from '../../i18n/format-error.ts';
import { killProcessTree } from '../os/kill-process-tree.ts';
import type { ClaudeLogins, LoginStatus, LoginTarget, LoginView } from '../../application/ports/claude-logins.ts';
import type { ClaudeRunTarget } from './claude-cli-env.ts';
import type { ClaudeCliRunner } from './claude-cli-runner.ts';

const LOGIN_TIMEOUT_MINUTES = 10;
const LOGOUT_TIMEOUT_MS = 60 * 1000;
/** No characters a shell or cmd.exe could interpret. */
const EMAIL_RE = /^[^\s@"'`&|<>^%;$()!]+@[^\s@"'`&|<>^%;$()!]+\.[^\s@"'`&|<>^%;$()!]+$/;
const CODE_RE = /^[A-Za-z0-9._~#-]{8,2048}$/;
const URL_RE = /https:\/\/\S+oauth\/authorize\S+/;
const MAX_OUTPUT_CHARS = 8000;

export type { LoginStatus, LoginView };

/** Snapshot taken before the CLI writes; after a login it accepts the result or restores the vault. */
export interface VaultProtection {
  verifyOrRestore(): { ok: true } | { ok: false; error: DomainError };
}

export interface ClaudeLoginSessionsOptions {
  readonly cli: ClaudeCliRunner;
  /** null when there is nothing to protect (a draft). */
  readonly protectVault: (account: LoginTarget) => VaultProtection | null;
  /** After a verified login (e.g. mark onboarding complete in the vault). */
  readonly afterLogin: (account: LoginTarget) => void;
  /** An error in the owner's language (default: English). */
  readonly describeError?: (err: unknown) => string;
}

interface LoginSession {
  readonly proc: ChildProcess;
  status: LoginStatus;
  url: string | null;
  output: string;
  readonly startedAt: number;
  error: string | null;
}

const view = (s: LoginSession | undefined): LoginView =>
  s ? { status: s.status, url: s.url, error: s.error, startedAt: s.startedAt } : { status: 'idle' };

export class ClaudeLoginSessions implements ClaudeLogins {
  readonly #options: ClaudeLoginSessionsOptions;
  readonly #describe: (err: unknown) => string;
  readonly #sessions = new Map<string, LoginSession>(); // accountId -> login in progress or finished

  constructor(options: ClaudeLoginSessionsOptions) {
    this.#options = options;
    this.#describe = options.describeError ?? formatErrorForConsole;
  }

  start(account: LoginTarget, email?: string): LoginView {
    if (account.isActive) throw new DomainError('ACTIVE_ACCOUNT_LOGIN');
    if (email && !EMAIL_RE.test(email)) throw new DomainError('INVALID_EMAIL');
    this.#options.cli.assertTokenUseAllowed(); // before touching a login already in progress
    this.cancel(account.id);
    const guard = this.#options.protectVault(account); // snapshot before the CLI writes anything
    const proc = this.#options.cli.spawn(account, ['auth', 'login', ...(email ? ['--email', email] : [])]);
    const s: LoginSession = { proc, status: 'waiting', url: null, output: '', startedAt: Date.now(), error: null };
    this.#sessions.set(account.id, s);

    const onData = (text: string) => {
      s.output = (s.output + text).slice(-MAX_OUTPUT_CHARS);
      s.url ??= URL_RE.exec(s.output)?.[0] ?? null;
    };
    proc.stdout?.setEncoding('utf8').on('data', onData);
    proc.stderr?.setEncoding('utf8').on('data', onData);
    const timer = setTimeout(() => {
      s.error = this.#describe(new DomainError('LOGIN_TIMEOUT', { minutes: LOGIN_TIMEOUT_MINUTES }));
      killProcessTree(proc);
    }, LOGIN_TIMEOUT_MINUTES * 60_000);
    proc.on('close', (code) => {
      clearTimeout(timer);
      if (s.status !== 'waiting') return; // cancelled
      this.#finish(account, s, code, guard);
    });
    proc.on('error', (err) => {
      clearTimeout(timer);
      s.status = 'failed';
      s.error = err.message;
    });
    return view(s);
  }

  submitCode(accountId: string, code: string | undefined): LoginView {
    const s = this.#sessions.get(accountId);
    if (!s || s.status !== 'waiting') throw new DomainError('LOGIN_NOT_PENDING');
    const trimmed = String(code ?? '').trim();
    if (!CODE_RE.test(trimmed)) throw new DomainError('INVALID_LOGIN_CODE');
    s.proc.stdin?.write(`${trimmed}\n`);
    return view(s);
  }

  status(accountId: string): LoginView {
    return view(this.#sessions.get(accountId));
  }

  cancel(accountId: string): void {
    const s = this.#sessions.get(accountId);
    if (s?.status === 'waiting') {
      s.status = 'cancelled';
      killProcessTree(s.proc);
    }
    this.#sessions.delete(accountId);
  }

  /** `claude auth logout`; resolves with the CLI's message. */
  async logout(account: ClaudeRunTarget): Promise<string> {
    const { code, stdout, stderr } = await this.#options.cli.run(account, ['auth', 'logout'], { timeoutMs: LOGOUT_TIMEOUT_MS });
    const out = `${stdout}${stderr}`.trim();
    if (code !== 0) throw new DomainError('CLAUDE_FAILED', { detail: out || `exit ${code}` });
    return out;
  }

  #finish(account: LoginTarget, s: LoginSession, code: number | null, guard: VaultProtection | null): void {
    if (code !== 0) {
      s.status = 'failed';
      s.error ??= s.output.trim().split('\n').slice(-2).join(' ') || `exit ${code}`;
      return;
    }
    try {
      const identity = guard ? guard.verifyOrRestore() : { ok: true as const };
      if (!identity.ok) {
        s.status = 'failed';
        s.error = this.#describe(identity.error);
        return;
      }
      this.#options.afterLogin(account); // else interactive `claude` asks to log in again
      s.status = 'success';
    } catch (err) {
      // e.g. the vault could not be restored: report it instead of crashing the server
      s.status = 'failed';
      s.error = err instanceof Error ? err.message : String(err);
    }
  }
}
