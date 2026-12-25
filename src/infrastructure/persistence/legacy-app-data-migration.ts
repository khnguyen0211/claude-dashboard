// One-time move of the dashboard's state from the app folder (data/, accounts.json: synced by
// OneDrive with the code) to the OS app-data folder (plan 02 D3). Run by the server and by the
// CLI before anything reads state, so whichever starts first moves it. Idempotent and lossless:
//   - a file is copied only where the destination has none; the copy is verified byte for byte
//   - the legacy file is deleted only after its copy verified, or when the destination already
//     holds identical bytes; a destination with DIFFERENT bytes is a conflict: both are kept
//   - nothing moves while a switch lock exists in the legacy folder (an old process mid-switch)
import fs from 'node:fs';
import path from 'node:path';

const SWITCH_LOCK = 'account-switch.lock';
const isTemporary = (name: string) => name.endsWith('.tmp') || name === SWITCH_LOCK;

export interface StateLocations {
  readonly dataDir: string;
  readonly accountsFile: string;
}

export interface MigrationResult {
  readonly moved: string[];
  readonly conflicts: string[];
  readonly skippedReason: 'nothing-to-move' | 'switch-in-progress' | null;
}

function sameBytes(a: string, b: string): boolean {
  return fs.readFileSync(a).equals(fs.readFileSync(b));
}

/** Moves one file; returns 'moved' | 'conflict' | 'identical'. */
function moveFile(from: string, to: string): 'moved' | 'conflict' | 'identical' {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  try {
    fs.copyFileSync(from, to, fs.constants.COPYFILE_EXCL);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err;
    if (!sameBytes(from, to)) return 'conflict';
    fs.rmSync(from);
    return 'identical';
  }
  if (!sameBytes(from, to)) throw new Error(`copy of ${from} to ${to} does not match`);
  fs.rmSync(from);
  return 'moved';
}

function legacyFiles(legacy: StateLocations, target: StateLocations): Array<[from: string, to: string]> {
  const pairs: Array<[string, string]> = [];
  if (fs.existsSync(legacy.accountsFile)) pairs.push([legacy.accountsFile, target.accountsFile]);
  if (fs.existsSync(legacy.dataDir)) {
    for (const entry of fs.readdirSync(legacy.dataDir, { withFileTypes: true })) {
      if (entry.isFile() && !isTemporary(entry.name))
        pairs.push([path.join(legacy.dataDir, entry.name), path.join(target.dataDir, entry.name)]);
    }
  }
  return pairs;
}

export function migrateLegacyAppData(legacy: StateLocations, target: StateLocations): MigrationResult {
  if (fs.existsSync(path.join(legacy.dataDir, SWITCH_LOCK))) return { moved: [], conflicts: [], skippedReason: 'switch-in-progress' };
  const pairs = legacyFiles(legacy, target);
  if (!pairs.length) return { moved: [], conflicts: [], skippedReason: 'nothing-to-move' };

  const moved: string[] = [];
  const conflicts: string[] = [];
  for (const [from, to] of pairs) {
    const outcome = moveFile(from, to);
    if (outcome === 'conflict') conflicts.push(from);
    else moved.push(from);
  }
  // Leave no empty data/ folder behind in the app folder
  if (fs.existsSync(legacy.dataDir) && fs.readdirSync(legacy.dataDir).length === 0) fs.rmdirSync(legacy.dataDir);
  return { moved, conflicts, skippedReason: null };
}

/** Startup step for the server and the CLI: migrate unless a test/copy chose its own location. */
export function ensureStateMigrated(
  paths: { dataDir: string; accountsFile: string; overridden: boolean },
  legacy: StateLocations,
  log: (line: string) => void,
): void {
  if (paths.overridden) return;
  const result = migrateLegacyAppData(legacy, paths);
  if (result.skippedReason === 'switch-in-progress')
    log(`[data] The old data was not moved (${legacy.dataDir}): a switch is unfinished there.`);
  if (result.moved.length) log(`[data] Moved ${result.moved.length} data file(s) to ${paths.dataDir}`);
  for (const file of result.conflicts)
    log(`[data] WARNING: ${file} differs from the one in ${paths.dataDir}; both are kept, please check them.`);
}
