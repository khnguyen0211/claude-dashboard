// Runs the official `claude auth login` / `claude auth logout` for an account in the background.
// The CLI opens the browser itself; if its local callback fails, the user pastes the code,
// which we forward to the process stdin.
// Login is only for accounts that are NOT active: it writes the token into the account's vault.
// Re-login of a saved account must end on the same Claude account (VaultIdentityGuard).
import { spawn } from 'node:child_process';
import { claudeEnvFor } from './claude-cli-env.js';
import { ensureOnboardingComplete } from './claude-onboarding-state.js';
import { assertNoSwitchInProgress } from './account-switch-lock.js';
import { VaultIdentityGuard } from './vault-identity-guard.js';
import { killProcessTree } from '../../src/infrastructure/os/kill-process-tree.ts';
import { DomainError } from '../../src/domain/shared/domain-error.ts';

const LOGIN_TIMEOUT_MS = 10 * 60 * 1000;
// No shell metacharacters (cmd or sh): the email goes through a shell
const EMAIL_RE = /^[^\s@"'`&|<>^%;$()!]+@[^\s@"'`&|<>^%;$()!]+\.[^\s@"'`&|<>^%;$()!]+$/;
const CODE_RE = /^[A-Za-z0-9._~#-]{8,2048}$/;
const URL_RE = /https:\/\/\S+oauth\/authorize\S+/;

const sessions = new Map(); // accountId -> { proc, status, url, output, startedAt, error }

// claude is a .cmd shim on Windows -> needs shell; all args are fixed or regex-validated.
function runClaude(account, args) {
  return spawn('claude', args, { env: claudeEnvFor(account), shell: true, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
}

/** Public, token-free view of a login session. */
function view(s) {
  if (!s) return { status: 'idle' };
  return { status: s.status, url: s.url, error: s.error, startedAt: s.startedAt };
}

export function startLogin(account, email) {
  if (account.isActive) throw new DomainError('ACTIVE_ACCOUNT_LOGIN');
  if (email && !EMAIL_RE.test(email)) throw new DomainError('INVALID_EMAIL');
  assertNoSwitchInProgress();
  cancelLogin(account.id);
  const guard = VaultIdentityGuard.forAccount(account); // snapshot before the CLI writes anything

  const args = ['auth', 'login'];
  if (email) args.push('--email', email);
  const proc = runClaude(account, args);
  const s = { proc, status: 'waiting', url: null, output: '', startedAt: Date.now(), error: null };
  sessions.set(account.id, s);

  const onData = (chunk) => {
    s.output = (s.output + chunk.toString()).slice(-8000);
    if (!s.url) s.url = s.output.match(URL_RE)?.[0] ?? null;
  };
  proc.stdout.on('data', onData);
  proc.stderr.on('data', onData);

  const timer = setTimeout(() => {
    s.error = 'Hết thời gian chờ (10 phút)';
    killProcessTree(proc);
  }, LOGIN_TIMEOUT_MS);

  proc.on('close', (code) => {
    clearTimeout(timer);
    if (s.status !== 'waiting') return; // cancelled
    if (code !== 0) {
      s.status = 'failed';
      s.error ??= s.output.trim().split('\n').slice(-2).join(' ') || `exit ${code}`;
      return;
    }
    const identity = guard ? guard.verifyOrRestore() : { ok: true };
    if (!identity.ok) {
      s.status = 'failed';
      s.error = identity.reason;
      return;
    }
    ensureOnboardingComplete(account); // else interactive `claude` asks to log in again
    s.status = 'success';
  });
  proc.on('error', (err) => {
    s.status = 'failed';
    s.error = err.message;
  });

  return view(s);
}

export function submitLoginCode(accountId, code) {
  const s = sessions.get(accountId);
  if (!s || s.status !== 'waiting') throw new DomainError('LOGIN_NOT_PENDING');
  const trimmed = String(code || '').trim();
  if (!CODE_RE.test(trimmed)) throw new DomainError('INVALID_LOGIN_CODE');
  s.proc.stdin.write(trimmed + '\n');
  return view(s);
}

export function getLoginStatus(accountId) {
  return view(sessions.get(accountId));
}

export function cancelLogin(accountId) {
  const s = sessions.get(accountId);
  if (s?.status === 'waiting') {
    s.status = 'cancelled';
    killProcessTree(s.proc);
  }
  sessions.delete(accountId);
}

/** Runs `claude auth logout`; resolves when the CLI exits. */
export function logout(account) {
  return new Promise((resolve, reject) => {
    assertNoSwitchInProgress();
    const proc = runClaude(account, ['auth', 'logout']);
    let out = '';
    proc.stdout.on('data', (c) => (out += c));
    proc.stderr.on('data', (c) => (out += c));
    proc.stdin.end();
    proc.on('close', (code) => (code === 0 ? resolve(out.trim()) : reject(new DomainError('CLAUDE_FAILED', { detail: out.trim() || `exit ${code}` }))));
    proc.on('error', (e) => reject(new DomainError('CLAUDE_FAILED', { detail: e.message }, { cause: e })));
  });
}
