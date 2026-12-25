// ProjectMemoryFiles over Claude Code's files. Mechanism (official setting): `autoMemoryDirectory` in
// <project>/.claude/settings.local.json, which Claude Code reads from any shell or IDE once the folder
// is trusted. A broken settings file is never rewritten (we would drop the owner's other keys).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { ConfigOwner, ProjectMemoryFiles, ProjectMemoryStatus } from '../../application/ports/project-memory.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import { InvalidJsonFileError, readJsonIfExists, writeJsonAtomic } from '../persistence/json-file.ts';
import { pathKey } from '../system/path-key.ts';
import { homeDir } from '../system/home-dir.ts';
import type { ClaudeConfigLayout } from './claude-config-layout.ts';
import { countMemoryFiles, mergeMemoryDirs } from './claude-memory-merge.ts';
import { projectDirsFor } from './claude-project-dirs.ts';
import { readState } from './state-file.ts';

const SETTING = 'autoMemoryDirectory';
const GIT_EXCLUDES = ['.claude/memory/', '.claude/settings.local.json'];

const sharedMemoryDir = (root: string) => path.join(root, '.claude', 'memory');
const localSettingsFile = (root: string) => path.join(root, '.claude', 'settings.local.json');
/** Claude Code requires an absolute path; forward slashes keep the JSON readable. */
const settingValue = (root: string) => sharedMemoryDir(root).replace(/\\/g, '/');
/** Stable short id of a project root (binds a passkey step-up to one project). */
const projectId = (root: string) => crypto.createHash('sha256').update(pathKey(root)).digest('hex').slice(0, 16);

function readSettings(file: string): Record<string, unknown> {
  try {
    return (readJsonIfExists(file) as Record<string, unknown> | undefined) ?? {};
  } catch (err) {
    if (err instanceof InvalidJsonFileError) throw new DomainError('SETTINGS_FILE_INVALID', { file }, { cause: err });
    throw err;
  }
}

/** Git root containing `dir`, or `dir` itself when not inside a repository. */
export function findProjectRoot(dir: string): { root: string; isGitRepo: boolean } {
  for (let cur = path.resolve(dir); ; cur = path.dirname(cur)) {
    if (fs.existsSync(path.join(cur, '.git'))) return { root: cur, isGitRepo: true };
    if (path.dirname(cur) === cur) return { root: path.resolve(dir), isGitRepo: false };
  }
}

/** Rejects folders where a project-local memory makes no sense (home, drive roots). */
export function assertUsableProjectDir(dir: string, home: string = homeDir()): void {
  if (!dir || !path.isAbsolute(dir)) throw new DomainError('PROJECT_PATH_NOT_ABSOLUTE');
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) throw new DomainError('PROJECT_DIR_NOT_FOUND', { dir });
  const resolved = path.resolve(dir);
  if (path.dirname(resolved) === resolved) throw new DomainError('PROJECT_DIR_IS_DRIVE_ROOT');
  if (`${pathKey(home)}/`.startsWith(`${pathKey(resolved)}/`)) throw new DomainError('PROJECT_DIR_IS_HOME'); // home, or a folder above it
}

/** Keep personal memory out of commits without touching the shared .gitignore. */
function excludeFromGit(root: string): boolean {
  const exclude = path.join(root, '.git', 'info', 'exclude');
  const current = fs.existsSync(exclude) ? fs.readFileSync(exclude, 'utf8') : '';
  const missing = GIT_EXCLUDES.filter((e) => !current.split(/\r?\n/).includes(e));
  if (!missing.length) return false;
  fs.mkdirSync(path.dirname(exclude), { recursive: true });
  fs.appendFileSync(
    exclude,
    `${current && !current.endsWith('\n') ? '\n' : ''}# Claude shared memory (local only)\n${missing.join('\n')}\n`,
  );
  return true;
}

export class FsProjectMemoryFiles implements ProjectMemoryFiles {
  readonly #layout: () => ClaudeConfigLayout;

  constructor(layout: () => ClaudeConfigLayout) {
    this.#layout = layout;
  }

  locate(dir: string): string {
    assertUsableProjectDir(dir, this.#layout().home);
    return findProjectRoot(dir).root;
  }

  status(root: string, owner: ConfigOwner): ProjectMemoryStatus {
    const configured = readSettings(localSettingsFile(root))[SETTING];
    const shared = sharedMemoryDir(root);
    const isShared = typeof configured === 'string' && pathKey(configured) === pathKey(shared);
    return {
      id: projectId(root),
      root,
      isGitRepo: findProjectRoot(root).isGitRepo,
      enabled: isShared,
      otherDirConfigured: typeof configured === 'string' && !isShared ? configured : null,
      sharedMemoryDir: shared,
      sharedMemoryFiles: countMemoryFiles(shared),
      settingsFile: localSettingsFile(root),
      accounts: [this.#ownerView(root, owner)],
    };
  }

  enable(root: string, owner: ConfigOwner) {
    const { privateMemoryDir, privateMemoryFiles } = this.#ownerView(root, owner);
    const merge = mergeMemoryDirs(
      privateMemoryDir && privateMemoryFiles ? [{ dir: privateMemoryDir, label: owner.id }] : [],
      sharedMemoryDir(root),
    );
    const settings = readSettings(localSettingsFile(root)); // keep every other key
    settings[SETTING] = settingValue(root);
    writeJsonAtomic(localSettingsFile(root), settings);
    return { merge, gitExcludeUpdated: findProjectRoot(root).isGitRepo ? excludeFromGit(root) : false };
  }

  disable(root: string): void {
    const file = localSettingsFile(root);
    const settings = readSettings(file);
    delete settings[SETTING];
    if (Object.keys(settings).length) writeJsonAtomic(file, settings);
    else fs.rmSync(file, { force: true });
  }

  launchedFolders(): string[] {
    return Object.keys((readState(this.#layout().live()).projects as Record<string, unknown>) || {});
  }

  /** Trust and pre-sharing memory of the project in the live config. */
  #ownerView(root: string, owner: ConfigOwner) {
    const live = this.#layout().live();
    const projects = (readState(live).projects as Record<string, { hasTrustDialogAccepted?: boolean }>) || {};
    const key = Object.keys(projects).find((k) => pathKey(k) === pathKey(root));
    const privateDir = projectDirsFor(live.projectsDir, root)[0];
    const privateMemoryDir = privateDir ? path.join(privateDir, 'memory') : null;
    return {
      ...owner,
      trusted: Boolean(key && projects[key]?.hasTrustDialogAccepted),
      privateMemoryDir,
      privateMemoryFiles: privateMemoryDir ? countMemoryFiles(privateMemoryDir) : 0,
    };
  }
}
