// Opens a new PowerShell window running Claude Code with the account's CLAUDE_CONFIG_DIR.
// Commands are fixed per mode (no user text is interpolated) to avoid injection.
// Hints are ASCII-only: Windows PowerShell 5.1 consoles often mis-render UTF-8 diacritics.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import { claudeEnvFor } from './claude-cli-env.js';

const MODES = {
  login: { cmd: 'claude', hint: 'Go /login trong Claude Code de dang nhap account nay.' },
  run: { cmd: 'claude', hint: '' },
  continue: { cmd: 'claude --continue', hint: 'Tiep tuc session gan nhat cua account nay trong thu muc hien tai.' },
};

export function launchTerminal(account, mode, cwd) {
  const spec = MODES[mode];
  if (!spec) throw new Error(`Unknown mode: ${mode}`);

  const workDir = cwd && cwd.trim() ? cwd.trim() : os.homedir();
  if (!fs.existsSync(workDir) || !fs.statSync(workDir).isDirectory()) {
    throw new Error(`Thu muc khong ton tai: ${workDir}`);
  }


  // Window title from the stored Claude profile; strip quote/escape chars before embedding in PowerShell.
  const title = `Claude - ${account.profile?.email || account.id}`.replace(/['"`$;]/g, '');
  const script = [
    `$Host.UI.RawUI.WindowTitle = '${title}'`,
    `Write-Host '[${title}] CLAUDE_CONFIG_DIR =' $env:CLAUDE_CONFIG_DIR -ForegroundColor Cyan`,
    spec.hint ? `Write-Host '${spec.hint}' -ForegroundColor Yellow` : '',
    spec.cmd,
  ]
    .filter(Boolean)
    .join('; ');

  // detached on Windows => child gets its own console window
  const child = spawn('powershell.exe', ['-NoExit', '-Command', script], {
    cwd: workDir,
    env: claudeEnvFor(account),
    detached: true,
    stdio: 'ignore',
  });
  child.unref();
  return { pid: child.pid, cwd: workDir, mode };
}
