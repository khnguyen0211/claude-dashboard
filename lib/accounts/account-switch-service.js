// One entry point for "make this account THE account of this machine", used by both the
// dashboard (POST /api/accounts/:id/switch) and the `claude-switch` CLI:
//   0. hold the machine-wide account-switch lock (dashboard and CLI exclude each other, and no
//      `claude -p` may start meanwhile, see account-switch-lock.js)
//   1. close EVERY running Claude Code process (owner's decision D6), the ones the user saw in the
//      preview; a session that appeared since the preview aborts the switch (SessionsChangedError)
//   2. merge each former per-account config dir into ~/.claude once (legacy data, see merge module)
//   3. move tokens: current -> its vault, target -> ~/.claude (all-or-nothing)
// No passkey step-up on purpose (owner's decision 06/10/2026): switching is routine.
import fs from 'node:fs';
import path from 'node:path';
import { getAccounts, getAccount } from './account-registry.js';
import { liveConfigPaths } from './claude-live-config.js';
import { switchActiveAccount } from './active-account-switcher.js';
import { mergeAccountDataIntoLive } from './claude-config-data-merge.js';
import { planTermination } from './claude-process-termination-plan.js';
import { findUnconfirmedSessions } from './claude-session-inventory.js';
import { defaultClaudeSessionControl } from './claude-session-control.js';
import { accountSwitchLock } from './account-switch-lock.js';
import { LockBusyError } from '../system/machine-lock.js';

const MERGED_MARKER = '.merged-into-live.json';

export class SessionsChangedError extends Error {
  constructor(sessions) {
    super('Có session Claude Code mới mở sau khi bạn xem danh sách. Xem lại danh sách rồi xác nhận lần nữa.');
    this.name = 'SessionsChangedError';
    this.sessions = sessions; // the current full list, for a new preview
  }
}

const savedAccounts = () => getAccounts().filter((a) => !a.draft);

const pendingMerge = (a) => fs.existsSync(a.vaultDir) && !fs.existsSync(path.join(a.vaultDir, MERGED_MARKER));

function getSwitchTarget(id) {
  const target = getAccount(id);
  if (!target || target.draft) throw new Error('Account không tồn tại');
  return target;
}

/** Nothing to do: already active and no legacy data waiting to be merged. */
const isNoOp = (target) => target.isActive && !savedAccounts().some(pendingMerge);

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
 * What a switch to `id` would do: which Claude Code sessions it closes. Read-only.
 * @param sessionControl `{ list, terminate }` (default: the real OS, see claude-session-control.js)
 */
export async function previewSwitch(id, { sessionControl = defaultClaudeSessionControl() } = {}) {
  const target = getSwitchTarget(id);
  if (isNoOp(target)) return { targetId: target.id, alreadyActive: true, sessions: [] };
  const { sessions } = await sessionControl.list();
  return { targetId: target.id, alreadyActive: false, sessions };
}

/**
 * @param confirmedPids pids from previewSwitch the user agreed to close; null = close whatever runs (CLI --yes)
 * @param stopRunning   false only for tests/diagnostics: running sessions would overwrite the switch
 * @returns { changed, from, to, stopped }
 */
export async function switchToAccount(id, { confirmedPids = null, stopRunning = true, log = () => {}, sessionControl = defaultClaudeSessionControl() } = {}) {
  const target = getSwitchTarget(id);
  if (isNoOp(target)) return { changed: false, from: target.id, to: target.id, stopped: 0 };

  let lock;
  try {
    lock = accountSwitchLock.acquire(`switch to ${target.id}`);
  } catch (err) {
    if (err instanceof LockBusyError) throw new Error(`Đang có một lần chuyển account khác (pid ${err.holder.pid}). Chờ nó xong rồi thử lại.`, { cause: err });
    throw err;
  }
  try {
    let stopped = 0;
    if (stopRunning) {
      const { sessions, processes } = await sessionControl.list();
      const unconfirmed = findUnconfirmedSessions(sessions, confirmedPids);
      if (unconfirmed.length) throw new SessionsChangedError(sessions);
      if (sessions.length) {
        log(`Closing ${sessions.length} Claude Code process(es)...`);
        await sessionControl.terminate(planTermination(processes, sessions.map((s) => s.pid), process.pid));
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
