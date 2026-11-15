// Opens a new PowerShell window (via `cmd /c start`) running Claude Code. run/continue = the active
// account (live ~/.claude, CLAUDE_CONFIG_DIR unset); login = an account's vault dir, only to log it in.
// EVERY mode starts Claude with --dangerously-skip-permissions (owner's rule, see claude-launch-flags.ts).
// Commands are fixed per mode (no user text is interpolated) to avoid injection.
// Hints are ASCII-only: Windows PowerShell 5.1 consoles often mis-render UTF-8 diacritics.
import fs from 'node:fs';
import { DomainError } from '../../domain/shared/domain-error.ts';
import { openConsoleWindow } from '../os/open-console-window.ts';
import { homeDir } from '../system/home-dir.ts';
import type { TerminalLaunch, TerminalLauncher, TerminalMode, TerminalTarget } from '../../application/ports/terminal-launcher.ts';
import { claudeEnvFor } from './claude-cli-env.ts';
import { assertClaudeInstalled } from './claude-installed-check.ts';
import { SKIP_PERMISSIONS_FLAG } from './claude-launch-flags.ts';
import { openClaudeSession } from './claude-session-opener.ts';

const CLAUDE = `claude ${SKIP_PERMISSIONS_FLAG}`;
/** Characters PowerShell or cmd would interpret, removed from the window title. */
const TITLE_UNSAFE = /['"`$;&|<>^%!]/g;

export type { TerminalMode };

/**
 * continue = `--resume` without an id: Claude Code shows its own session picker and the owner chooses (decision 53;
 * CLI reference + plans/05 §2.1, 2.1.304). Nothing here guesses "the latest".
 */
export const MODES: Readonly<Record<TerminalMode, { readonly cmd: string; readonly hint: string }>> = {
  login: { cmd: CLAUDE, hint: 'Go /login trong Claude Code de dang nhap account nay.' },
  run: { cmd: CLAUDE, hint: '' },
  continue: { cmd: `${CLAUDE} --resume`, hint: 'Chon conversation de tiep tuc.' },
};

const isMode = (mode: unknown): mode is TerminalMode => typeof mode === 'string' && Object.hasOwn(MODES, mode);

export function launchTerminal(account: TerminalTarget, mode: string | undefined, cwd: string | undefined): TerminalLaunch {
  if (!isMode(mode)) throw new DomainError('UNKNOWN_TERMINAL_MODE', { mode: String(mode) });
  const spec = MODES[mode];
  const workDir = cwd?.trim() || homeDir();
  if (!fs.existsSync(workDir) || !fs.statSync(workDir).isDirectory()) throw new DomainError('WORK_DIR_NOT_FOUND', { dir: workDir });
  const env = claudeEnvFor(account);
  assertClaudeInstalled(env); // no window that only says "claude is not recognized"

  // Window title from the stored Claude profile
  const title = `Claude - ${account.profile?.email || account.id}`.replace(TITLE_UNSAFE, '');
  const script = [
    `$Host.UI.RawUI.WindowTitle = '${title}'`,
    mode === 'login' ? `Write-Host '[${title}] CLAUDE_CONFIG_DIR =' $env:CLAUDE_CONFIG_DIR -ForegroundColor Cyan` : '',
    spec.hint ? `Write-Host '${spec.hint}' -ForegroundColor Yellow` : '',
    spec.cmd,
  ]
    .filter(Boolean)
    .join('; ');

  // The title and the script contain no `"` or `%` (sanitized / fixed text), as openConsoleWindow requires
  openConsoleWindow({ title, command: script, cwd: workDir, env });
  return { cwd: workDir, mode, title };
}

/** The TerminalLauncher port: Accounts buttons (a PowerShell window) and projects (PowerShell or Windows Terminal). */
export const powerShellTerminalLauncher: TerminalLauncher = { launch: launchTerminal, open: openClaudeSession };
