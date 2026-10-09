#!/usr/bin/env node
// Shell-agnostic core of `claude-switch` (the PowerShell wrapper claude-switch.ps1 calls it).
// Single-active-account model: switching changes THE account of the whole machine (every shell,
// IDE and new session uses ~/.claude), until the next switch. See lib/accounts/account-switch-service.js.
//
//   node claude-switch.mjs list                         accounts, "*" = active
//   node claude-switch.mjs emails                       one email per line (tab completion)
//   node claude-switch.mjs switch <email|part> [--yes]  close EVERY Claude Code process, make the account active
//   node claude-switch.mjs pick <dir>                   session id to resume in <dir> (empty if none)
//   node claude-switch.mjs doctor                       Claude Code compatibility + unclassified state keys
//
// `switch` lists the processes it will close first and asks for confirmation on a terminal;
// without a terminal (stdin not a TTY) it needs --yes.
// Output is ASCII: Windows PowerShell 5.1 consoles mangle UTF-8 diacritics.
import readline from 'node:readline/promises';
import { getAccounts } from '../lib/accounts/account-registry.js';
import { readAccountStatus } from '../lib/accounts/account-status-reader.js';
import { currentLayout } from '../src/infrastructure/claude-code/claude-config-layout.ts';
import { findAccount, previewSwitch, switchToAccount } from '../lib/accounts/account-switch-service.js';
import { pickLatestConversation } from '../src/infrastructure/claude-code/claude-project-dirs.ts';
import { DomainError } from '../src/domain/shared/domain-error.ts';
import { formatErrorAscii } from '../src/i18n/format-error.ts';
import { stripDiacritics } from '../src/domain/shared/text.ts';
import { APP_PATHS } from '../lib/app-paths.js';
import { legacyStateLocations } from '../src/infrastructure/system/app-paths.ts';
import { ensureStateMigrated } from '../src/infrastructure/persistence/legacy-app-data-migration.ts';
import { ClaudeCliRunner } from '../src/infrastructure/claude-code/claude-cli-runner.ts';
import { CompatibilityProbe } from '../src/infrastructure/claude-code/compatibility-probe.ts';
import { AccountScopedKeyPolicy } from '../src/infrastructure/claude-code/account-scoped-key-policy.ts';
import { readState } from '../src/infrastructure/claude-code/state-file.ts';
import { runDoctor } from '../src/interfaces/cli/doctor-command.ts';

const say = (s) => console.log(stripDiacritics(String(s)));

function list() {
  const accounts = getAccounts().filter((a) => !a.draft);
  if (!accounts.some((a) => a.isActive)) say('(no active account: ~/.claude is logged out or not in the dashboard)');
  for (const a of accounts) {
    const s = readAccountStatus(a);
    const state = a.isActive ? 'ACTIVE' : s.connected ? 'ready' : s.identityMismatch ? 'wrong account in vault (reconnect on dashboard)' : 'logged out (reconnect on dashboard)';
    say(`${a.isActive ? '*' : ' '} ${String(s.email || a.profile?.email || a.id).padEnd(34)} ${state}`);
  }
}

function printSessions(sessions) {
  say(`This closes ${sessions.length} Claude Code process(es):`);
  for (const s of sessions) {
    const label = [s.kind, s.name].filter(Boolean).join(' ');
    say(`  - pid ${s.pid}  ${label}${s.isAncestor ? '  (this terminal runs inside it)' : ''}`);
    say(`      ${s.cwd || s.commandLine}`);
  }
}

async function confirmed(yes) {
  if (yes) return true;
  if (!process.stdin.isTTY) {
    say('Not a terminal: re-run with --yes to close them and switch.');
    return false;
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question('Close them and switch? [y/N] ');
  rl.close();
  return /^y(es)?$/i.test(answer.trim());
}

async function switchCommand(rest) {
  const target = findAccount(rest.find((r) => !r.startsWith('--')));
  const who = target.profile?.email || target.id;
  const preview = await previewSwitch(target.id);
  if (preview.sessions.length) {
    printSessions(preview.sessions);
    if (!(await confirmed(rest.includes('--yes')))) {
      say('Cancelled, nothing changed.');
      process.exitCode = 3;
      return;
    }
  }
  try {
    const r = await switchToAccount(target.id, { confirmedPids: preview.sessions.map((s) => s.pid), log: say });
    say(r.changed ? `Switched the whole machine to ${who}` : `Already using ${who}`);
  } catch (err) {
    if (!DomainError.is(err, 'SESSIONS_CHANGED')) throw err;
    say(formatErrorAscii(err));
    printSessions(err.details.sessions);
    process.exitCode = 4;
  }
}

function doctor() {
  const layout = currentLayout();
  const compatibility = new CompatibilityProbe({
    cli: new ClaudeCliRunner(),
    locations: () => [layout.live(), ...getAccounts().map((a) => layout.vault(a.vaultDir))],
  });
  const keyPolicy = () => {
    const policy = AccountScopedKeyPolicy.load();
    return { checkedAt: policy.checkedAt, claudeCodeVersion: policy.claudeCodeVersion, unclassified: policy.unclassifiedCandidates(readState(layout.live())) };
  };
  return runDoctor({ compatibility, keyPolicy, print: say }).then((code) => {
    process.exitCode = code;
  });
}

async function main([cmd, ...rest]) {
  ensureStateMigrated(APP_PATHS, legacyStateLocations(), say); // before anything reads state (plan 02 D3)
  switch (cmd) {
    case 'list':
      return list();
    case 'emails':
      return getAccounts().filter((a) => !a.draft && a.profile?.email).forEach((a) => console.log(a.profile.email));
    case 'switch':
      return switchCommand(rest);
    case 'doctor':
      return doctor();
    case 'pick':
      return console.log(pickLatestConversation(currentLayout().live().projectsDir, rest[0] || process.cwd()) || '');
    default:
      say('Usage: claude-switch.mjs list | emails | switch <email> [--yes] | pick <dir> | doctor');
      process.exitCode = 2;
  }
}

main(process.argv.slice(2)).catch((err) => {
  // Expected failures: their message. Bugs: the generic message, then the stack for diagnosis.
  console.error(formatErrorAscii(err));
  if (!DomainError.is(err)) console.error(err?.stack ?? err);
  process.exitCode = 1;
});
