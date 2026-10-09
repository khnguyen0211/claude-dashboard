// Snapshot of every process on the machine. Windows: Get-CimInstance (with creation times, needed
// to see through PID reuse, see process-tree.ts). Elsewhere: `ps`. One strategy per platform.
import { execFile } from 'node:child_process';

export interface ProcessRecord {
  readonly ProcessId: number;
  readonly ParentProcessId: number;
  readonly Name: string;
  readonly ExecutablePath: string | null;
  readonly CommandLine: string | null;
  /** Creation time (epoch ms); Windows only. */
  readonly CreatedMs?: number;
}

const MAX_OUTPUT = 32 * 1024 * 1024;

export function runForOutput(file: string, args: readonly string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(file, args, { windowsHide: true, maxBuffer: MAX_OUTPUT }, (err, stdout) => (err ? reject(err) : resolve(stdout)));
  });
}

const WINDOWS_QUERY =
  '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-CimInstance Win32_Process | ' +
  'Select-Object ProcessId,ParentProcessId,Name,ExecutablePath,CommandLine,' +
  '@{n="CreatedMs";e={ if ($_.CreationDate) { [DateTimeOffset]::new($_.CreationDate).ToUnixTimeMilliseconds() } else { 0 } }} ' +
  '| ConvertTo-Json -Compress';

async function listWindowsProcesses(): Promise<ProcessRecord[]> {
  const out = await runForOutput('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', WINDOWS_QUERY]);
  const parsed: unknown = JSON.parse(out || '[]');
  return (Array.isArray(parsed) ? parsed : [parsed]) as ProcessRecord[]; // a single process is not wrapped in an array
}

/** `ps -eo pid=,ppid=,comm=,args=` lines -> records (pure, exported for tests). */
export function parsePsOutput(out: string): ProcessRecord[] {
  return out
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => {
      const [pid = '', ppid = '', comm = '', ...args] = line.trim().split(/\s+/);
      return {
        ProcessId: Number(pid),
        ParentProcessId: Number(ppid),
        Name: comm.split('/').pop() ?? comm,
        ExecutablePath: comm,
        CommandLine: args.join(' '),
      };
    });
}

export async function listAllProcesses(platform: NodeJS.Platform = process.platform): Promise<ProcessRecord[]> {
  if (platform === 'win32') return listWindowsProcesses();
  return parsePsOutput(await runForOutput('ps', ['-eo', 'pid=,ppid=,comm=,args=']));
}
