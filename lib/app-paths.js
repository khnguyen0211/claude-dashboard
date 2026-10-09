// Transitional: state locations for the lib/ modules that still read module-level paths.
// The source of truth is src/infrastructure/system/app-paths.ts; this file goes once lib/ is ported.
import { resolveAppPaths } from '../src/infrastructure/system/app-paths.ts';

const paths = resolveAppPaths();

export const APP_PATHS = paths;
export const DATA_DIR = paths.dataDir;
export const ACCOUNTS_FILE = paths.accountsFile;
