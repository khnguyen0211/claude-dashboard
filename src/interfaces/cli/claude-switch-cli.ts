// `claude-switch` commands over the same use cases as the dashboard (same lock, same journal):
//   list                         accounts, "*" = active
//   emails                       one email per line (tab completion)
//   switch <email|part> [--yes]  close EVERY Claude Code process, make the account active
//   pick <dir>                   session id to resume in <dir> (empty if none)
//   doctor                       Claude Code compatibility + unclassified state keys
// `switch` lists the processes it will close first and asks on a terminal; without one it needs --yes.
// Exit codes: 0 ok, 1 error, 2 usage, 3 cancelled, 4 sessions changed meanwhile.
import type { AccountQueries } from '../../application/accounts/account-queries.ts';
import type { AccountReader } from '../../application/accounts/account-reader.ts';
import type { SwitchAccount } from '../../application/accounts/switch/switch-account.ts';
import type { ClaudeSession } from '../../application/ports/claude-session-manager.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import { formatErrorAscii } from '../../i18n/format-error.ts';

export interface ClaudeSwitchApp {
  readonly reader: AccountReader;
  readonly queries: Pick<AccountQueries, 'find'>;
  readonly switching: Pick<SwitchAccount, 'preview' | 'execute'>;
}

export interface CliIo {
  /** One line for people (made ASCII by the caller). */
  readonly say: (line: string) => void;
  /** One raw line for scripts (emails, session id). */
  readonly out: (line: string) => void;
  /** Ask a yes/no question; null when there is no terminal to ask on. */
  readonly confirm: (question: string) => Promise<boolean | null>;
  readonly pickConversation: (dir: string) => string | null;
  readonly doctor: () => Promise<number>;
  readonly cwd: string;
}

const STATE_TEXT: Readonly<Record<string, string>> = {
  active: 'ACTIVE',
  ready: 'ready',
  mismatch: 'wrong account in vault (reconnect on dashboard)',
};

function list(app: ClaudeSwitchApp, io: CliIo): number {
  const views = app.reader
    .entries()
    .filter((e) => !e.account.draft)
    .map((e) => app.reader.view(e));
  if (!views.some((v) => v.isActive)) io.say('(no active account: ~/.claude is logged out or not in the dashboard)');
  for (const v of views)
    io.say(
      `${v.isActive ? '*' : ' '} ${String(v.email || v.id).padEnd(34)} ${STATE_TEXT[v.state] ?? 'logged out (reconnect on dashboard)'}`,
    );
  return 0;
}

function printSessions(sessions: readonly ClaudeSession[], io: CliIo): void {
  io.say(`This closes ${sessions.length} Claude Code process(es):`);
  for (const s of sessions) {
    const label = [s.kind, s.name].filter(Boolean).join(' ');
    io.say(`  - pid ${s.pid}  ${label}${s.isAncestor ? '  (this terminal runs inside it)' : ''}`);
    io.say(`      ${s.cwd || s.commandLine}`);
  }
}

async function switchCommand(app: ClaudeSwitchApp, rest: readonly string[], io: CliIo): Promise<number> {
  const target = app.queries.find(rest.find((r) => !r.startsWith('--')) ?? '');
  const who = target.email || target.id;
  const preview = await app.switching.preview(target.id);
  if (preview.sessions.length) {
    printSessions(preview.sessions, io);
    const yes = rest.includes('--yes') || (await io.confirm('Close them and switch? [y/N] '));
    if (yes === null) io.say('Not a terminal: re-run with --yes to close them and switch.');
    if (!yes) {
      io.say('Cancelled, nothing changed.');
      return 3;
    }
  }
  try {
    const result = await app.switching.execute(target.id, { confirmedPids: preview.sessions.map((s) => s.pid), log: io.say });
    io.say(result.changed ? `Switched the whole machine to ${who}` : `Already using ${who}`);
    return 0;
  } catch (err) {
    if (!DomainError.is(err, 'SESSIONS_CHANGED')) throw err;
    io.say(formatErrorAscii(err));
    printSessions((err.details?.sessions ?? []) as ClaudeSession[], io);
    return 4;
  }
}

/** @returns the process exit code */
export async function runClaudeSwitch([cmd, ...rest]: readonly string[], app: ClaudeSwitchApp, io: CliIo): Promise<number> {
  switch (cmd) {
    case 'list':
      return list(app, io);
    case 'emails':
      for (const e of app.reader.entries()) if (!e.account.draft && e.account.profile?.email) io.out(e.account.profile.email);
      return 0;
    case 'switch':
      return switchCommand(app, rest, io);
    case 'pick':
      io.out(io.pickConversation(rest[0] || io.cwd) ?? '');
      return 0;
    case 'doctor':
      return io.doctor();
    default:
      io.say('Usage: claude-switch.mjs list | emails | switch <email> [--yes] | pick <dir> | doctor');
      return 2;
  }
}
