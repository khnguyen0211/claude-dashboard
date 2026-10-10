// Claude Code's file layout, in ONE place (plan 02 N1 / §3.7). Verified on Windows with Claude Code
// 2.1.292–2.1.295 (10/10/2026):
//   live config (CLAUDE_CONFIG_DIR unset): ~/.claude/ (+ .credentials.json) and ~/.claude.json
//   CLAUDE_CONFIG_DIR=<dir>:             <dir>/.credentials.json and <dir>/.claude.json
// The dashboard's vaults use the second form: ~/.claude-<accountId> (or a configDir from accounts.json).
import path from 'node:path';
import type { ClaudeConfigLocation } from '../../application/ports/claude-config-location.ts';
import { homeDir } from '../system/home-dir.ts';

export const CREDENTIALS_FILE_NAME = '.credentials.json';
export const STATE_FILE_NAME = '.claude.json';
const VAULT_PREFIX = '.claude-';

export class ClaudeConfigLayout {
  readonly #home: string;

  constructor(home: string) {
    this.#home = home;
  }

  get home(): string {
    return this.#home;
  }

  /** The config every Claude Code session on this machine uses. */
  live(): ClaudeConfigLocation {
    const dir = path.join(this.#home, '.claude');
    return {
      dir,
      envConfigDir: null,
      stateFile: path.join(this.#home, STATE_FILE_NAME),
      credentialsFile: path.join(dir, CREDENTIALS_FILE_NAME),
      projectsDir: path.join(dir, 'projects'),
    };
  }

  /** A config selected with CLAUDE_CONFIG_DIR (an account's vault). */
  vault(dir: string): ClaudeConfigLocation {
    return {
      dir,
      envConfigDir: dir,
      stateFile: path.join(dir, STATE_FILE_NAME),
      credentialsFile: path.join(dir, CREDENTIALS_FILE_NAME),
      projectsDir: path.join(dir, 'projects'),
    };
  }

  /** ~/.claude-<id> */
  defaultVaultDir(accountId: string): string {
    return path.join(this.#home, `${VAULT_PREFIX}${accountId}`);
  }

  /** "~/x" -> <home>/x (accounts.json stores vault dirs with a leading ~). */
  expandHome(p: string): string {
    return p.startsWith('~') ? path.join(this.#home, p.slice(1)) : p;
  }

  /** <home>/x -> "~/x" (how accounts.json stores vault dirs); other paths unchanged. */
  collapseHome(p: string): string {
    const rel = path.relative(this.#home, p);
    return rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? `~/${rel.split(path.sep).join('/')}` : p;
  }

  /** Only ~/.claude-* folders may ever be deleted by the dashboard (never ~/.claude itself). */
  isDeletableVaultDir(dir: string): boolean {
    return path.dirname(path.resolve(dir)) === path.resolve(this.#home) && path.basename(dir).startsWith(VAULT_PREFIX);
  }
}

/** The layout of this app's home (CAD_HOME in tests), resolved on every call. */
export function currentLayout(): ClaudeConfigLayout {
  return new ClaudeConfigLayout(homeDir());
}
