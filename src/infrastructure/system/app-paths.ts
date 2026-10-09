// Where the dashboard keeps its files.
// - Code and pages live in the app folder (appRoot): public/, dashboard/, handbook/, node_modules/.
// - Machine-specific state (accounts.json, passkeys, activations…) lives OUTSIDE the source tree,
//   in the OS per-user app-data folder (plan 02 D3): it is personal, must not sync to OneDrive
//   with the code, and OneDrive file locks made atomic renames fail (N3).
//   Windows: %LOCALAPPDATA%\claude-account-dashboard · macOS: ~/Library/Application Support/… ·
//   Linux: $XDG_STATE_HOME (or ~/.local/state)/claude-account-dashboard
// CAD_DATA_DIR / CAD_ACCOUNTS_FILE override the state locations (tests, a copy on another port).
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const APP_FOLDER_NAME = 'claude-account-dashboard';

export interface AppPaths {
  readonly appRoot: string;
  readonly dataDir: string;
  readonly accountsFile: string;
  readonly publicDir: string;
  readonly dashboardDir: string;
  readonly handbookDir: string;
  readonly webauthnBundleDir: string;
  /** True when CAD_DATA_DIR / CAD_ACCOUNTS_FILE chose the state location (no legacy migration then). */
  readonly overridden: boolean;
}

/** The repository folder (this file is src/infrastructure/system/app-paths.ts). */
export const APP_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

/** OS per-user folder for the dashboard's state. */
export function defaultDataDir(env: NodeJS.ProcessEnv, platform: NodeJS.Platform, home: string): string {
  if (platform === 'win32') return path.join(env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'), APP_FOLDER_NAME);
  if (platform === 'darwin') return path.join(home, 'Library', 'Application Support', APP_FOLDER_NAME);
  return path.join(env.XDG_STATE_HOME || path.join(home, '.local', 'state'), APP_FOLDER_NAME);
}

export function resolveAppPaths(
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
  home: string = os.homedir(),
  appRoot: string = APP_ROOT,
): AppPaths {
  const dataDir = env.CAD_DATA_DIR || defaultDataDir(env, platform, home);
  return {
    appRoot,
    dataDir,
    accountsFile: env.CAD_ACCOUNTS_FILE || path.join(dataDir, 'accounts.json'),
    publicDir: path.join(appRoot, 'public'),
    dashboardDir: path.join(appRoot, 'dashboard'),
    handbookDir: path.join(appRoot, 'handbook'),
    webauthnBundleDir: path.join(appRoot, 'node_modules', '@simplewebauthn', 'browser', 'dist', 'bundle'),
    overridden: Boolean(env.CAD_DATA_DIR || env.CAD_ACCOUNTS_FILE),
  };
}

/** Where versions before D3 kept the state: inside the app folder. */
export function legacyStateLocations(appRoot: string = APP_ROOT): { dataDir: string; accountsFile: string } {
  return { dataDir: path.join(appRoot, 'data'), accountsFile: path.join(appRoot, 'accounts.json') };
}
