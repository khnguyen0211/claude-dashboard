// When a running process started. Windows only, through a short PowerShell (about a second), so ask rarely: it tells whether the
// program that has a pid now is the one that had it before (pids are used again).
import { execFileSync } from 'node:child_process';

const TIMEOUT_MS = 15_000;

/** Epoch ms; null = no such process, not Windows, or it could not be told. */
export function processStartedAt(pid: number): number | null {
  if (process.platform !== 'win32' || !Number.isInteger(pid) || pid <= 0) return null;
  const script = `[DateTimeOffset]::new((Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}').CreationDate).ToUnixTimeMilliseconds()`;
  try {
    const out = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
      windowsHide: true,
      timeout: TIMEOUT_MS,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return /^\d+$/.test(out.trim()) ? Number(out.trim()) : null;
  } catch {
    return null;
  }
}
