// Opens Claude Code for a project (TerminalLauncher.open): with the machine's account (live ~/.claude) or another
// account's own config folder (CLAUDE_CONFIG_DIR, documented for several accounts at once; plans/16), a
// conversation whose id is always known up front, in PowerShell or a Windows Terminal tab.
//   new    -> claude --dangerously-skip-permissions --session-id <uuid>
//   choose -> claude --dangerously-skip-permissions --resume (no id: Claude Code's own list, the owner picks; decision 53)
//   resume -> claude --dangerously-skip-permissions --resume <uuid>
//   fork   -> claude --dangerously-skip-permissions --resume <uuid> --fork-session --session-id <copy uuid>
//             (the copy is written under exactly that id: checked with real Claude Code 2.1.304, plans/05 §2.4 K6)
// Only fixed flags and checked UUIDs reach the command line (verified with `claude --help`, 2.1.302);
// the project name only goes into the window title, without diacritics or characters a shell interprets.
import fs from 'node:fs';
import type { ClaudeSessionSpec, OpenRequest } from '../../application/ports/terminal-launcher.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import { stripDiacritics } from '../../domain/shared/text.ts';
import { openConsoleWindow } from '../os/open-console-window.ts';
import { openWindowsTerminalTab } from '../os/open-windows-terminal.ts';
import { claudeEnvFor } from './claude-cli-env.ts';
import { assertClaudeInstalled } from './claude-installed-check.ts';
import { SKIP_PERMISSIONS_FLAG } from './claude-launch-flags.ts';

export const SESSION_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** Characters PowerShell, cmd or wt would interpret: removed from titles. */
const TITLE_UNSAFE = /['"`$;&|<>^%!\\]/g;
const MAX_TITLE = 60;

/** The `claude` command line of a session spec; SESSION_ID_INVALID unless every id is a UUID. */
export function claudeCommand(session: ClaudeSessionSpec): string {
  if (session.kind === 'choose') return `claude ${SKIP_PERMISSIONS_FLAG} --resume`;
  const ids = session.kind === 'fork' ? [session.sessionId, session.copyId] : [session.sessionId];
  if (!ids.every((id) => SESSION_ID_RE.test(id))) throw new DomainError('SESSION_ID_INVALID');
  const base = `claude ${SKIP_PERMISSIONS_FLAG}`;
  if (session.kind === 'new') return `${base} --session-id ${session.sessionId}`;
  if (session.kind === 'resume') return `${base} --resume ${session.sessionId}`;
  return `${base} --resume ${session.sessionId} --fork-session --session-id ${session.copyId}`;
}

/** "Café · CRM" -> "Claude - Cafe - CRM": ASCII, nothing a shell would interpret, bounded. */
export function safeTitle(text: string): string {
  const ascii = stripDiacritics(text).replace(/[·]/g, '-').replace(TITLE_UNSAFE, '').replace(/\s+/g, ' ').trim();
  return `Claude - ${ascii}`.slice(0, MAX_TITLE).trim();
}

/**
 * The config folder is chosen in the command itself, not only in the environment handed to the terminal: a tab opened in a
 * Windows Terminal that already runs may get that program's environment instead, and would silently use the wrong account.
 */
export function sessionScript(session: ClaudeSessionSpec, envConfigDir: string | null): string {
  const config = envConfigDir
    ? `$env:CLAUDE_CONFIG_DIR = '${envConfigDir.replace(/'/g, "''")}'`
    : 'Remove-Item Env:CLAUDE_CONFIG_DIR -ErrorAction SilentlyContinue';
  return `${config}; ${claudeCommand(session)}`;
}

export async function openClaudeSession({ target, session, cwd, title, terminal }: OpenRequest): Promise<void> {
  if (!fs.existsSync(cwd) || !fs.statSync(cwd).isDirectory()) throw new DomainError('WORK_DIR_NOT_FOUND', { dir: cwd });
  const command = sessionScript(session, target.envConfigDir);
  const windowTitle = safeTitle(title);
  const env = claudeEnvFor(target);
  assertClaudeInstalled(env); // no window that only says "claude is not recognized"
  const script = `$Host.UI.RawUI.WindowTitle = '${windowTitle}'; ${command}`;
  if (terminal === 'windows-terminal' && (await openWindowsTerminalTab({ title: windowTitle, command, cwd, env }))) return;
  // PowerShell window (also the fallback when Windows Terminal is not installed); no `"` or `%` in it
  openConsoleWindow({ title: windowTitle, command: script, cwd, env });
}
