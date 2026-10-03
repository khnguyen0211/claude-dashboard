// Runs the official `claude auth login` / `claude auth logout` for an account in the background.
// The CLI opens the browser itself; if its local callback fails, the user pastes the code,
// which we forward to the process stdin.
import { spawn, execFile } from 'node:child_process';
import { claudeEnvFor } from './claude-cli-env.js';
import { ensureOnboardingComplete } from './claude-onboarding-state.js';

const LOGIN_TIMEOUT_MS = 10 * 60 * 1000;
const EMAIL_RE = /^[^\s@"'&|<>^%]+@[^\s@"'&|<>^%]+\.[^\s@"'&|<>^%]+$/;
const CODE_RE = /^[A-Za-z0-9._~#\-]{8,2048}$/;
const URL_RE = /https:\/\/\S+oauth\/authorize\S+/;

const sessions = new Map(); // accountId -> { proc, status, url, output, startedAt, error }

// claude is a .cmd shim on Windows -> needs shell; all args are fixed or regex-validated.
function runClaude(account, args) {
  return spawn('claude', args, { env: claudeEnvFor(account), shell: true, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
}

// With shell:true, proc.kill() only kills cmd.exe — kill the whole tree instead.
function killTree(proc) {
  if (process.platform === 'win32') execFile('taskkill', ['/PID', String(proc.pid), '/T', '/F'], () => {});
  else proc.kill();
}

/** Public, token-free view of a login session. */
function view(s) {
  if (!s) return { status: 'idle' };
  return { status: s.status, url: s.url, error: s.error, startedAt: s.startedAt };
}

export function startLogin(account, email) {
  if (email && !EMAIL_RE.test(email)) throw new Error('Email không hợp lệ');
  cancelLogin(account.id);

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
    killTree(proc);
  }, LOGIN_TIMEOUT_MS);

  proc.on('close', (code) => {
    clearTimeout(timer);
    if (s.status !== 'waiting') return; // cancelled
    if (code === 0) {
      ensureOnboardingComplete(account); // else interactive `claude` asks to log in again
      s.status = 'success';
    } else {
      s.status = 'failed';
      s.error ??= s.output.trim().split('\n').slice(-2).join(' ') || `exit ${code}`;
    }
  });
  proc.on('error', (err) => {
    s.status = 'failed';
    s.error = err.message;
  });

  return view(s);
}

export function submitLoginCode(accountId, code) {
  const s = sessions.get(accountId);
  if (!s || s.status !== 'waiting') throw new Error('Không có phiên đăng nhập đang chờ');
  const trimmed = String(code || '').trim();
  if (!CODE_RE.test(trimmed)) throw new Error('Code không hợp lệ');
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
    killTree(s.proc);
  }
  sessions.delete(accountId);
}

/** Runs `claude auth logout`; resolves when the CLI exits. */
export function logout(account) {
  return new Promise((resolve, reject) => {
    const proc = runClaude(account, ['auth', 'logout']);
    let out = '';
    proc.stdout.on('data', (c) => (out += c));
    proc.stderr.on('data', (c) => (out += c));
    proc.stdin.end();
    proc.on('close', (code) => (code === 0 ? resolve(out.trim()) : reject(new Error(out.trim() || `exit ${code}`))));
    proc.on('error', reject);
  });
}
