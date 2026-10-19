// Opens Claude Code for a project (TerminalLauncher.open): the machine's account (live ~/.claude), a
// conversation whose id is always known up front, in PowerShell or a Windows Terminal tab.
//   new    -> claude --dangerously-skip-permissions --session-id <uuid>
//   resume -> claude --dangerously-skip-permissions --resume <uuid> [--fork-session]
// Only fixed flags and a checked UUID reach the command line (verified with `claude --help`, 2.1.302);
// the project name only goes into the window title, without diacritics or characters a shell interprets.
import fs from 'node:fs';
import type { ClaudeSessionSpec, OpenRequest } from '../../application/ports/terminal-launcher.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import { stripDiacritics } from '../../domain/shared/text.ts';
import { openConsoleWindow } from '../os/open-console-window.ts';
import { openWindowsTerminalTab } from '../os/open-windows-terminal.ts';
import { claudeEnvFor } from './claude-cli-env.ts';
import { SKIP_PERMISSIONS_FLAG } from './claude-launch-flags.ts';

export const SESSION_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/** Characters PowerShell, cmd or wt would interpret: removed from titles. */
const TITLE_UNSAFE = /['"`$;&|<>^%!\\]/g;
const MAX_TITLE = 60;

/** The `claude` command line of a session spec; SESSION_ID_INVALID unless the id is a UUID. */
export function claudeCommand(session: ClaudeSessionSpec): string {
  if (!SESSION_ID_RE.test(session.sessionId)) throw new DomainError('SESSION_ID_INVALID');
  const base = `claude ${SKIP_PERMISSIONS_FLAG}`;
  if (session.kind === 'new') return `${base} --session-id ${session.sessionId}`;
  return `${base} --resume ${session.sessionId}${session.fork ? ' --fork-session' : ''}`;
}

/** "Dự án · CRM" -> "Claude - Du an - CRM": ASCII, nothing a shell would interpret, bounded. */
export function safeTitle(text: string): string {
  const ascii = stripDiacritics(text).replace(/[·]/g, '-').replace(TITLE_UNSAFE, '').replace(/\s+/g, ' ').trim();
  return `Claude - ${ascii}`.slice(0, MAX_TITLE).trim();
}

export async function openClaudeSession({ target, session, cwd, title, terminal }: OpenRequest): Promise<void> {
  if (!fs.existsSync(cwd) || !fs.statSync(cwd).isDirectory()) throw new DomainError('WORK_DIR_NOT_FOUND', { dir: cwd });
  const command = claudeCommand(session);
  const windowTitle = safeTitle(title);
  const env = claudeEnvFor(target);
  const script = `$Host.UI.RawUI.WindowTitle = '${windowTitle}'; ${command}`;
  if (terminal === 'windows-terminal' && (await openWindowsTerminalTab({ title: windowTitle, command, cwd, env }))) return;
  // PowerShell window (also the fallback when Windows Terminal is not installed); no `"` or `%` in it
  openConsoleWindow({ title: windowTitle, command: script, cwd, env });
}
