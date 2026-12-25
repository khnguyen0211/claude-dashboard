// The TerminalLauncher port. `openLogin`: a PowerShell window running Claude Code on an account's vault, only to log it in; it
// starts in the temp folder, where nothing of the owner's is (Claude Code runs without permission prompts, decision 92).
// `open` (projects and chosen folders): claude-session-opener.ts.
// EVERY window starts Claude with --dangerously-skip-permissions (owner's rule, see claude-launch-flags.ts).
// The command is fixed (no user text is interpolated) to avoid injection.
// Hints are ASCII-only: Windows PowerShell 5.1 consoles often mis-render UTF-8.
import os from 'node:os';
import type { TerminalLauncher, TerminalTarget } from '../../application/ports/terminal-launcher.ts';
import { openConsoleWindow } from '../os/open-console-window.ts';
import { claudeEnvFor } from './claude-cli-env.ts';
import { assertClaudeInstalled } from './claude-installed-check.ts';
import { SKIP_PERMISSIONS_FLAG } from './claude-launch-flags.ts';
import { openClaudeSession } from './claude-session-opener.ts';

/** Characters PowerShell or cmd would interpret, removed from the window title. */
const TITLE_UNSAFE = /['"`$;&|<>^%!]/g;

export function openLoginWindow(account: TerminalTarget): void {
  const env = claudeEnvFor(account);
  assertClaudeInstalled(env); // no window that only says "claude is not recognized"
  const title = `Claude - ${account.profile?.email || account.id}`.replace(TITLE_UNSAFE, '');
  const script = [
    `$Host.UI.RawUI.WindowTitle = '${title}'`,
    `Write-Host '[${title}] CLAUDE_CONFIG_DIR =' $env:CLAUDE_CONFIG_DIR -ForegroundColor Cyan`,
    `Write-Host 'Type /login in Claude Code to log in to this account.' -ForegroundColor Yellow`,
    `claude ${SKIP_PERMISSIONS_FLAG}`,
  ].join('; ');
  // The title and the script contain no `"` or `%` (sanitized / fixed text), as openConsoleWindow requires
  openConsoleWindow({ title, command: script, cwd: os.tmpdir(), env });
}

export const powerShellTerminalLauncher: TerminalLauncher = { open: openClaudeSession, openLogin: openLoginWindow };
