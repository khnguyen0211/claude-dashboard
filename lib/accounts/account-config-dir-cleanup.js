// Discards draft accounts created by the "add account" popup: removes the list entry
// and deletes the config dir that the draft created.
// Safety: only dirs named ~/.claude-<id> (never ~/.claude) are deleted, and junctions are
// unlinked first so shared folders in ~/.claude are never followed.
import fs from 'node:fs';
import path from 'node:path';
import { getAccounts, getAccount, removeAccount } from './account-registry.js';
import { homeDir } from '../../src/infrastructure/system/home-dir.ts';
import { DomainError } from '../../src/domain/shared/domain-error.ts';

function unlinkLinks(dir) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.lstatSync(full).isSymbolicLink()) fs.unlinkSync(full); // junction -> remove link only
  }
}

/** Deletes a secondary account's config dir (~/.claude-*). Never touches ~/.claude. */
export function deleteSecondaryConfigDir(configDir) {
  const home = homeDir();
  const name = path.basename(configDir);
  const isSafe = path.dirname(configDir) === home && name.startsWith('.claude-');
  if (!isSafe || !fs.existsSync(configDir)) return;
  unlinkLinks(configDir);
  // Retries cover file handles still held by a just-killed `claude auth login` process
  fs.rmSync(configDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}

export function discardDraft(id) {
  const account = getAccount(id);
  if (!account) throw new DomainError('ACCOUNT_NOT_FOUND');
  if (!account.draft) throw new DomainError('NOT_A_DRAFT');
  removeAccount(id);
  deleteSecondaryConfigDir(account.configDir);
}

/** Clean up drafts abandoned by a closed tab / server restart. */
export function discardAllDrafts() {
  for (const a of getAccounts().filter((x) => x.draft)) discardDraft(a.id);
}
