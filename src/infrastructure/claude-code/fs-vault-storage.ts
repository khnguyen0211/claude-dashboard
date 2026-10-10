// Vault folders on disk (~/.claude-<id>). Safety rules:
//   - only folders the layout calls deletable (~/.claude-*) are ever deleted, never ~/.claude
//   - links (junctions) inside are unlinked first, so shared folders are never followed
//   - a new vault is marked as already merged (B7): only folders from before the single-account
//     model can hold conversations to merge into ~/.claude
import fs from 'node:fs';
import path from 'node:path';
import type { VaultStorage } from '../../application/ports/claude-configs.ts';
import { writeJsonAtomic } from '../persistence/json-file.ts';
import { currentLayout, type ClaudeConfigLayout } from './claude-config-layout.ts';
import { ensureVaultOnboarded } from './vault-onboarding.ts';

/** Written in a vault once its old data is in ~/.claude (or when it never had any). */
export const MERGED_MARKER = '.merged-into-live.json';

function unlinkLinks(dir: string): void {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.lstatSync(full).isSymbolicLink()) fs.unlinkSync(full); // junction -> remove the link only
  }
}

export class FsVaultStorage implements VaultStorage {
  readonly #layout: () => ClaudeConfigLayout;
  readonly #now: () => Date;

  constructor({ layout = currentLayout, now = () => new Date() }: { layout?: () => ClaudeConfigLayout; now?: () => Date } = {}) {
    this.#layout = layout;
    this.#now = now;
  }

  exists(dir: string): boolean {
    return fs.existsSync(dir);
  }

  create(dir: string): void {
    fs.mkdirSync(dir, { recursive: true });
    writeJsonAtomic(path.join(dir, MERGED_MARKER), { mergedAt: this.#now().toISOString(), createdEmpty: true });
  }

  delete(dir: string): void {
    if (!this.#layout().isDeletableVaultDir(dir) || !fs.existsSync(dir)) return;
    unlinkLinks(dir);
    // Retries cover file handles still held by a just-stopped `claude auth login`
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }

  markOnboarded(dir: string): void {
    ensureVaultOnboarded({ isActive: false, vaultDir: dir }, this.#layout());
  }
}
