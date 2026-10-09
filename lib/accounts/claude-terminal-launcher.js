// Opens a new PowerShell window (via `cmd /c start`) running Claude Code. run/continue = the active
// account (live ~/.claude, CLAUDE_CONFIG_DIR unset); login = an account's vault dir, only to log it in.
// EVERY mode starts Claude with --dangerously-skip-permissions (owner's rule, see claude-launch-flags.js).
// Commands are fixed per mode (no user text is interpolated) to avoid injection.
// Hints are ASCII-only: Windows PowerShell 5.1 consoles often mis-render UTF-8 diacritics.
import fs from 'node:fs';
import { claudeEnvFor } from '../../src/infrastructure/claude-code/claude-cli-env.ts';
import { currentLayout } from '../../src/infrastructure/claude-code/claude-config-layout.ts';
import { pickLatestConversation } from '../../src/infrastructure/claude-code/claude-project-dirs.ts';
import { SKIP_PERMISSIONS_FLAG } from '../../src/infrastructure/claude-code/claude-launch-flags.ts';
import { openConsoleWindow } from '../../src/infrastructure/os/open-console-window.ts';
import { homeDir } from '../../src/infrastructure/system/home-dir.ts';
import { DomainError } from '../../src/domain/shared/domain-error.ts';

const SESSION_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const CLAUDE = `claude ${SKIP_PERMISSIONS_FLAG}`;

export const MODES = {
  login: { cmd: CLAUDE, hint: 'Go /login trong Claude Code de dang nhap account nay.' },
  run: { cmd: CLAUDE, hint: '' },
  continue: { cmd: `${CLAUDE} --continue`, hint: 'Tiep tuc session gan nhat trong thu muc hien tai.' },
};

/** "continue" resumes the latest conversation that has a reply (plain --continue may pick an empty one). */
export function commandFor(mode, workDir) {
  const spec = MODES[mode];
  if (mode !== 'continue') return spec.cmd;
  const id = pickLatestConversation(currentLayout().live().projectsDir, workDir);
  return id && SESSION_ID_RE.test(id) ? `${CLAUDE} --resume ${id}` : spec.cmd;
}

export function launchTerminal(account, mode, cwd) {
  const spec = MODES[mode];
  if (!spec) throw new DomainError('UNKNOWN_TERMINAL_MODE', { mode: String(mode) });

  const workDir = cwd && cwd.trim() ? cwd.trim() : homeDir();
  if (!fs.existsSync(workDir) || !fs.statSync(workDir).isDirectory()) {
    throw new DomainError('WORK_DIR_NOT_FOUND', { dir: workDir });
  }

  // Window title from the stored Claude profile; strip chars that PowerShell or cmd would interpret.
  const title = `Claude - ${account.profile?.email || account.id}`.replace(/['"`$;&|<>^%!]/g, '');
  const script = [
    `$Host.UI.RawUI.WindowTitle = '${title}'`,
    mode === 'login' ? `Write-Host '[${title}] CLAUDE_CONFIG_DIR =' $env:CLAUDE_CONFIG_DIR -ForegroundColor Cyan` : '',
    spec.hint ? `Write-Host '${spec.hint}' -ForegroundColor Yellow` : '',
    commandFor(mode, workDir),
  ]
    .filter(Boolean)
    .join('; ');

  // The title and the script contain no `"` or `%` (sanitized / fixed text), as openConsoleWindow requires
  openConsoleWindow({ title, command: script, cwd: workDir, env: claudeEnvFor(account) });
  return { cwd: workDir, mode, title };
}
