// Transitional: the resolved locations for lib/ modules that still read module-level paths.
// The source of truth is src/infrastructure/system/app-paths.ts (removed once lib/ is ported).
import { resolveAppPaths } from '../src/infrastructure/system/app-paths.ts';

const paths = resolveAppPaths();

export const APP_PATHS = paths;
export const APP_ROOT = paths.appRoot;
export const DATA_DIR = paths.dataDir;
export const ACCOUNTS_FILE = paths.accountsFile;
export const PUBLIC_DIR = paths.publicDir;
export const DASHBOARD_DIR = paths.dashboardDir;
export const HANDBOOK_DIR = paths.handbookDir;
export const WEBAUTHN_BROWSER_BUNDLE_DIR = paths.webauthnBundleDir;
