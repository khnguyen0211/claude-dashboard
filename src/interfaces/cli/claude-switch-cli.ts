// `claude-switch` commands over the same use cases as the dashboard (same lock, same journal):
//   list                         accounts, "*" = active
//   emails                       one email per line (tab completion)
//   switch <email|part> [--yes]  close EVERY Claude Code process, make the account active
//   doctor                       Claude Code compatibility + unclassified state keys
// Which conversation to open after a switch is Claude Code's own /resume picker (claude-switch.ps1, decision 53).
// `switch` lists the processes it will close first and asks on a terminal; without one it needs --yes. A program called like Claude
// Code that is not recognised is asked for one by one; --yes does not answer for it: it is left open and named (decision 97).
// Exit codes: 0 ok, 1 error, 2 usage, 3 cancelled, 4 sessions changed meanwhile.
import type { AccountQueries } from '../../application/accounts/account-queries.ts';
import type { SwitchAccount } from '../../application/accounts/switch/switch-account.ts';
import type { ClaudeSession } from '../../application/ports/claude-session-manager.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import { formatErrorAscii } from '../../i18n/format-error.ts';

export interface ClaudeSwitchApp {
  readonly queries: Pick<AccountQueries, 'find' | 'saved' | 'savedEmails'>;
  readonly switching: Pick<SwitchAccount, 'preview' | 'execute'>;
}

export interface CliIo {
  /** One line for people (made ASCII by the caller). */
  readonly say: (line: string) => void;
  /** One raw line for scripts (emails, session id). */
  readonly out: (line: string) => void;
  /** Ask a yes/no question; null when there is no terminal to ask on. */
  readonly confirm: (question: string) => Promise<boolean | null>;
  readonly doctor: () => Promise<number>;
}

const STATE_TEXT: Readonly<Record<string, string>> = {
  active: 'ACTIVE',
  ready: 'ready',
  mismatch: 'wrong account in vault (reconnect on dashboard)',
};

function list(app: ClaudeSwitchApp, io: CliIo): number {
  const views = app.queries.saved();
  if (!views.some((v) => v.state === 'active')) io.say('(no active account: ~/.claude is logged out or not in the dashboard)');
  for (const v of views)
    io.say(
      `${v.state === 'active' ? '*' : ' '} ${String(v.email || v.id).padEnd(34)} ${STATE_TEXT[v.state] ?? 'logged out (reconnect on dashboard)'}`,
    );
  return 0;
}

function printSessions(
  sessions: readonly ClaudeSession[],
  io: CliIo,
  title = `This closes ${sessions.length} Claude Code process(es):`,
): void {
  io.say(title);
  for (const s of sessions) {
    const label = [s.kind, s.name, s.account?.email].filter(Boolean).join(' ');
    io.say(`  - pid ${s.pid}  ${label}${s.isAncestor ? '  (this terminal runs inside it)' : ''}`);
    io.say(`      ${s.cwd || s.commandLine}`);
  }
}

/** Pids of the programs nobody recognised that the owner wants closed. */
async function strangersToClose(strangers: readonly ClaudeSession[], ask: boolean, io: CliIo): Promise<number[]> {
  const close: number[] = [];
  if (strangers.length) io.say('Not recognised as Claude Code (left open, one that is would go on with the old account):');
  for (const s of strangers) {
    io.say(`  - pid ${s.pid}  ${s.commandLine}`);
    if (ask && (await io.confirm('    Close it too? [y/N] '))) close.push(s.pid);
  }
  return close;
}

async function switchCommand(app: ClaudeSwitchApp, rest: readonly string[], io: CliIo): Promise<number> {
  const target = app.queries.find(rest.find((r) => !r.startsWith('--')) ?? '');
  const who = target.email || target.id;
  const preview = await app.switching.preview(target.id);
  const all = rest.includes('--yes');
  const [known, strangers] = [true, false].map((k) => preview.sessions.filter((s) => s.recognised === k)) as [
    ClaudeSession[],
    ClaudeSession[],
  ];
  const closeToo = await strangersToClose(strangers, !all, io);
  if (known.length) {
    printSessions(known, io);
    const yes = all || (await io.confirm('Close them and switch? [y/N] '));
    if (yes === null) io.say('Not a terminal: re-run with --yes to close them and switch.');
    if (!yes) {
      io.say('Cancelled, nothing changed.');
      return 3;
    }
  }
  try {
    const result = await app.switching.execute(target.id, {
      confirmedPids: [...known.map((s) => s.pid), ...closeToo],
      keptPids: strangers.map((s) => s.pid).filter((pid) => !closeToo.includes(pid)),
      log: io.say,
    });
    io.say(result.changed ? `Switched the whole machine to ${who}` : `Already using ${who}`);
    return 0;
  } catch (err) {
    if (!DomainError.is(err, 'SESSIONS_CHANGED')) throw err;
    io.say(formatErrorAscii(err));
    printSessions((err.details?.sessions ?? []) as ClaudeSession[], io, 'Running now (nothing was switched):');
    return 4;
  }
}

/** @returns the process exit code */
export async function runClaudeSwitch([cmd, ...rest]: readonly string[], app: ClaudeSwitchApp, io: CliIo): Promise<number> {
  switch (cmd) {
    case 'list':
      return list(app, io);
    case 'emails':
      for (const email of app.queries.savedEmails()) io.out(email);
      return 0;
    case 'switch':
      return switchCommand(app, rest, io);
    case 'doctor':
      return io.doctor();
    default:
      io.say('Usage: claude-switch.mjs list | emails | switch <email> [--yes] | doctor');
      return 2;
  }
}
