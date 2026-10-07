// One entry point for "make this account THE account of this machine", used by both the
// dashboard (POST /api/accounts/:id/switch) and the `claude-switch` CLI:
//   1. close running Claude Code sessions (they hold the old token and rewrite the live files)
//   2. merge each former per-account config dir into ~/.claude once (legacy data, see merge module)
//   3. move tokens: current -> its vault, target -> ~/.claude
// No passkey step-up on purpose (owner's decision 06/10/2026): switching is routine.
import fs from 'node:fs';
import path from 'node:path';
import { getAccounts, getAccount } from './account-registry.js';
import { liveConfigPaths } from './claude-live-config.js';
import { switchActiveAccount } from './active-account-switcher.js';
import { mergeAccountDataIntoLive } from './claude-config-data-merge.js';
import { listClaudeCodeProcesses, stopClaudeCodeProcesses } from './claude-code-process-control.js';

const MERGED_MARKER = '.merged-into-live.json';

const savedAccounts = () => getAccounts().filter((a) => !a.draft);

const pendingMerge = (a) => fs.existsSync(a.vaultDir) && !fs.existsSync(path.join(a.vaultDir, MERGED_MARKER));

/** Merge every saved account's vault into ~/.claude once (no-op for vaults already merged). */
export function mergeLegacyAccountData({ log = () => {} } = {}) {
  const live = liveConfigPaths();
  const results = [];
  for (const account of savedAccounts()) {
    const { vaultDir } = account;
    const marker = path.join(vaultDir, MERGED_MARKER);
    if (!pendingMerge(account)) continue;
    const summary = mergeAccountDataIntoLive({ vaultDir, live, label: account.id });
    fs.writeFileSync(marker, JSON.stringify({ mergedAt: new Date().toISOString(), summary }, null, 2) + '\n');
    const moved = summary.copied + summary.replacedWithLonger;
    if (moved || summary.historyLines || summary.parked.length) {
      log(`Merged old data of ${account.profile?.email || account.id} into ~/.claude: ${moved} files, `
        + `${summary.historyLines} history lines, ${summary.parked.length} kept as *.from-${account.id}`);
    }
    results.push({ id: account.id, summary });
  }
  return results;
}

/** Find a saved account by id, exact email, or a unique part of the email (case-insensitive). */
export function findAccount(query) {
  const q = String(query || '').trim().toLowerCase();
  const accounts = savedAccounts();
  const byId = accounts.find((a) => a.id.toLowerCase() === q);
  if (byId) return byId;
  const email = (a) => String(a.profile?.email || '').toLowerCase();
  const exact = accounts.filter((a) => email(a) === q);
  const matches = exact.length ? exact : accounts.filter((a) => q && email(a).includes(q));
  if (matches.length === 1) return matches[0];
  const known = accounts.map((a) => a.profile?.email || a.id).join(', ');
  throw new Error(matches.length ? `"${query}" khớp nhiều account: ${known}` : `Không có account "${query}". Có: ${known}`);
}

/**
 * @param stopRunning false only for tests/diagnostics: running sessions would overwrite the switch
 * @returns { changed, from, to, stopped }
 */
export async function switchToAccount(id, { stopRunning = true, log = () => {} } = {}) {
  const target = getAccount(id);
  if (!target || target.draft) throw new Error('Account không tồn tại');
  // Already active: nothing to do, unless old per-account data still waits to be merged (first run)
  if (target.isActive && !savedAccounts().some(pendingMerge)) return { changed: false, from: target.id, to: target.id, stopped: 0 };

  let stopped = 0;
  if (stopRunning) {
    const running = await listClaudeCodeProcesses();
    if (running.length) {
      log(`Closing ${running.length} running Claude session(s)...`);
      await stopClaudeCodeProcesses(running);
      stopped = running.length;
    }
  }
  mergeLegacyAccountData({ log });
  const result = target.isActive
    ? { changed: false, from: target.id, to: target.id }
    : switchActiveAccount({ target, accounts: savedAccounts() });
  return { ...result, stopped };
}
