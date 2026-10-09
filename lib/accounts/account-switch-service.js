// One entry point for "make this account THE account of this machine", used by both the
// dashboard (POST /api/accounts/:id/switch) and the `claude-switch` CLI:
//   0. hold the machine-wide account-switch lock (dashboard and CLI exclude each other, and no
//      `claude -p` may start meanwhile, see account-switch-lock.js)
//   1. close EVERY running Claude Code process (owner's decision D6), the ones the user saw in the
//      preview; a session that appeared since the preview aborts the switch (SESSIONS_CHANGED)
//   2. merge each former per-account config dir into ~/.claude once (legacy data, see merge module)
//   3. move tokens: current -> its vault, target -> ~/.claude (all-or-nothing)
// No passkey step-up on purpose (owner's decision 06/10/2026): switching is routine.
import fs from 'node:fs';
import path from 'node:path';
import { getAccounts, getAccount } from './account-registry.js';
import { currentLayout } from '../../src/infrastructure/claude-code/claude-config-layout.ts';
import { assertSwitchSupported } from '../../src/infrastructure/claude-code/compatibility-probe.ts';
import { switchActiveAccount } from './active-account-switcher.js';
import { mergeAccountDataIntoLive } from './claude-config-data-merge.js';
import { findUnconfirmedSessions } from '../../src/infrastructure/claude-code/claude-session-inventory.ts';
import { defaultClaudeSessionManager } from '../../src/infrastructure/claude-code/claude-session-manager.ts';
import { accountSwitchLock } from './account-switch-lock.js';
import { LockBusyError } from '../../src/infrastructure/system/machine-lock.ts';
import { DomainError } from '../../src/domain/shared/domain-error.ts';
import { writeJsonAtomic } from '../../src/infrastructure/persistence/json-file.ts';

const MERGED_MARKER = '.merged-into-live.json';

const savedAccounts = () => getAccounts().filter((a) => !a.draft);

const pendingMerge = (a) => fs.existsSync(a.vaultDir) && !fs.existsSync(path.join(a.vaultDir, MERGED_MARKER));

function getSwitchTarget(id) {
  const target = getAccount(id);
  if (!target || target.draft) throw new DomainError('ACCOUNT_NOT_FOUND');
  return target;
}

/** Locks the switch (SWITCH_BLOCKED_INCOMPATIBLE) when Claude Code no longer keeps tokens in files we can move. */
function assertTokensMovable() {
  const layout = currentLayout();
  assertSwitchSupported([layout.live(), ...savedAccounts().map((a) => layout.vault(a.vaultDir))]);
}

/** Nothing to do: already active and no legacy data waiting to be merged. */
const isNoOp = (target) => target.isActive && !savedAccounts().some(pendingMerge);

/** Merge every saved account's vault into ~/.claude once (no-op for vaults already merged). */
export function mergeLegacyAccountData({ log = () => {} } = {}) {
  const live = currentLayout().live();
  const results = [];
  for (const account of savedAccounts()) {
    const { vaultDir } = account;
    const marker = path.join(vaultDir, MERGED_MARKER);
    if (!pendingMerge(account)) continue;
    const summary = mergeAccountDataIntoLive({ vaultDir, live, label: account.id });
    writeJsonAtomic(marker, { mergedAt: new Date().toISOString(), summary });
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
  throw new DomainError(matches.length ? 'ACCOUNT_QUERY_AMBIGUOUS' : 'ACCOUNT_QUERY_NO_MATCH', { query: String(query ?? ''), known });
}

/**
 * What a switch to `id` would do: which Claude Code sessions it closes. Read-only.
 * @param {string} id
 * @param {{ sessionManager?: import('../../src/application/ports/claude-session-manager.ts').ClaudeSessionManager }} [options]
 *   running Claude Code sessions (default: the real OS)
 */
export async function previewSwitch(id, { sessionManager = defaultClaudeSessionManager() } = {}) {
  const target = getSwitchTarget(id);
  if (isNoOp(target)) return { targetId: target.id, alreadyActive: true, sessions: [] };
  assertTokensMovable(); // say so before the owner confirms closing sessions
  return { targetId: target.id, alreadyActive: false, sessions: await sessionManager.list() };
}

/**
 * options.confirmedPids: pids from previewSwitch the user agreed to close; null = close whatever runs (CLI --yes)
 * options.stopRunning: false only for tests/diagnostics (running sessions would overwrite the switch)
 * @param {string} id
 * @param {{ confirmedPids?: number[] | null, stopRunning?: boolean, log?: (line: string) => void,
 *   sessionManager?: import('../../src/application/ports/claude-session-manager.ts').ClaudeSessionManager }} [options]
 * @returns {Promise<{ changed: boolean, from: string | null, to: string, stopped: number }>}
 */
export async function switchToAccount(id, { confirmedPids = null, stopRunning = true, log = () => {}, sessionManager = defaultClaudeSessionManager() } = {}) {
  const target = getSwitchTarget(id);
  if (isNoOp(target)) return { changed: false, from: target.id, to: target.id, stopped: 0 };
  assertTokensMovable(); // before closing anything

  let lock;
  try {
    lock = accountSwitchLock.acquire(`switch to ${target.id}`);
  } catch (err) {
    if (err instanceof LockBusyError) throw new DomainError('SWITCH_ALREADY_RUNNING', { pid: err.holder.pid }, { cause: err });
    throw err;
  }
  try {
    let stopped = 0;
    if (stopRunning) {
      const sessions = await sessionManager.list();
      const unconfirmed = findUnconfirmedSessions(sessions, confirmedPids);
      if (unconfirmed.length) throw new DomainError('SESSIONS_CHANGED', {}, { details: { sessions } }); // the full list, for a new preview
      if (sessions.length) {
        log(`Closing ${sessions.length} Claude Code process(es)...`);
        await sessionManager.stop(sessions);
        stopped = sessions.length;
      }
    }
    mergeLegacyAccountData({ log });
    // Already active: we only came this far for the one-time legacy merge
    const result = target.isActive
      ? { changed: false, from: target.id, to: target.id }
      : switchActiveAccount({ target, accounts: savedAccounts() });
    return { ...result, stopped };
  } finally {
    lock.release();
  }
}
