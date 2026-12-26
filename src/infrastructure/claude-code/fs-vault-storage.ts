// Vault folders on disk (~/.claude-<id>). Safety rules:
//   - only folders the layout calls deletable (~/.claude-*) are ever deleted, never ~/.claude
//   - links (junctions) inside are unlinked first, so shared folders are never followed
//   - a removal first renames the folder (`.removing`): whole or not at all, and an unfinished one is seen at the next start
//   - a new vault is marked as already merged (B7): only folders from before the single-account
//     model can hold conversations to merge into ~/.claude
import fs from 'node:fs';
import path from 'node:path';
import type { VaultStorage } from '../../application/ports/claude-configs.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import { writeJsonAtomic } from '../persistence/json-file.ts';
import { currentLayout, type ClaudeConfigLayout } from './claude-config-layout.ts';
import { ensureVaultOnboarded } from './vault-onboarding.ts';

/** Written in a vault once its old data is in ~/.claude (or when it never had any). */
export const MERGED_MARKER = '.merged-into-live.json';

const ASIDE = '.removing';
/** A program that just ended may hold the folder a moment longer. */
const RENAME_TRIES = 6;
const RENAME_WAIT_MS = 150;

function renameFreed(from: string, to: string): void {
  for (let attempt = 1; ; attempt++) {
    try {
      return fs.renameSync(from, to);
    } catch (err) {
      const inUse = ['EPERM', 'EBUSY', 'EACCES'].includes((err as NodeJS.ErrnoException).code ?? '');
      if (!inUse) throw err;
      if (attempt >= RENAME_TRIES) throw new DomainError('VAULT_IN_USE', { dir: from }, { cause: err });
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, RENAME_WAIT_MS);
    }
  }
}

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

  setAside(dir: string): string | null {
    if (!this.#layout().isDeletableVaultDir(dir) || !fs.existsSync(dir)) return null;
    const aside = `${dir}${ASIDE}`;
    this.delete(aside); // what an older removal left
    renameFreed(dir, aside);
    return aside;
  }

  interrupted(): string[] {
    const { home } = this.#layout();
    return fs
      .readdirSync(home)
      .filter((name) => name.endsWith(ASIDE) && this.#layout().isDeletableVaultDir(path.join(home, name)))
      .map((name) => path.join(home, name.slice(0, -ASIDE.length)));
  }

  putBack(dir: string): void {
    if (!fs.existsSync(dir)) renameFreed(`${dir}${ASIDE}`, dir);
  }

  finishRemoval(dir: string): void {
    this.delete(`${dir}${ASIDE}`);
  }

  markOnboarded(dir: string): void {
    ensureVaultOnboarded({ isActive: false, vaultDir: dir }, this.#layout());
  }
}
