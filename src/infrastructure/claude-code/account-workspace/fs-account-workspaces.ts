// AccountWorkspaces on disk: what is shared is DATA (shared-config-entries.json, with the date and version it was checked).
// Claude Code documents one config folder per account (authentication docs, "Log in with multiple accounts"); each one starts
// empty, so the owner's setup is linked, imported or copied into it here. The token file is never opened.
import fs from 'node:fs';
import type { AccountWorkspaces } from '../../../application/ports/account-workspaces.ts';
import type { ClaudeConfigLocation } from '../../../application/ports/claude-config-location.ts';
import { DomainError } from '../../../domain/shared/domain-error.ts';
import { copyFromLive, shareInstructions, shareState, type SharedStateKeys } from './shared-config-files.ts';
import { shareFolder, type SharedFolder } from './shared-folder-links.ts';

interface SharedConfigEntries {
  readonly links: readonly SharedFolder[];
  readonly copies: readonly string[];
  readonly state: SharedStateKeys;
}

export function loadSharedConfigEntries(file: URL = new URL('./shared-config-entries.json', import.meta.url)): SharedConfigEntries {
  return JSON.parse(fs.readFileSync(file, 'utf8')) as SharedConfigEntries;
}

export class FsAccountWorkspaces implements AccountWorkspaces {
  readonly #live: () => ClaudeConfigLocation;
  readonly #entries: SharedConfigEntries;

  constructor({ live, entries = loadSharedConfigEntries() }: { live: () => ClaudeConfigLocation; entries?: SharedConfigEntries }) {
    this.#live = live;
    this.#entries = entries;
  }

  prepare(vault: ClaudeConfigLocation, accountId: string): void {
    const live = this.#live();
    try {
      for (const folder of this.#entries.links) shareFolder(vault.dir, live.dir, folder, accountId);
      shareInstructions(vault.dir, live.dir);
      for (const name of this.#entries.copies) copyFromLive(vault.dir, live.dir, name);
      shareState(vault, live, this.#entries.state);
    } catch (err) {
      if (DomainError.is(err)) throw err;
      // Typically EPERM / EBUSY: another program has the folder open
      throw new DomainError('ACCOUNT_WORKSPACE_NOT_READY', { dir: vault.dir }, { cause: err });
    }
  }
}
