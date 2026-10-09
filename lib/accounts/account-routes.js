// /api/accounts/* — protected endpoints (caller must check the session first).
import { sendJson, readBody } from '../http/http-helpers.js';
import { getAccounts, getAccount, addDraftAccount, saveProfile, removeAccount } from './account-registry.js';
import { discardDraft, deleteSecondaryConfigDir } from './account-config-dir-cleanup.js';
import { verifyAuthentication } from '../auth/passkey-auth-service.js';
import { readAccountStatus } from './account-status-reader.js';
import { scanUsageEntries } from '../usage/session-log-usage-scanner.js';
import { summarizeUsage } from '../usage/usage-summary-aggregator.js';
import { launchTerminal } from './claude-terminal-launcher.js';
import { setupSecondaryConfigDir } from './account-config-dir-setup.js';
import { startLogin, submitLoginCode, getLoginStatus, cancelLogin, logout } from './claude-login-session-manager.js';
import { activateSession, getLastActivation, forgetActivation } from './claude-session-activator.js';
import { readUsageLimits, invalidateUsageLimits } from '../usage/claude-usage-limits-reader.js';
import { switchToAccount, previewSwitch, mergeLegacyAccountData, SessionsChangedError } from './account-switch-service.js';

/** Non-secret profile fields worth remembering once an account has connected. */
function snapshotOf(s) {
  const { accountUuid, email, displayName, organizationName, subscriptionType, rateLimitTier } = s;
  return { accountUuid, email, displayName, organizationName, subscriptionType, rateLimitTier };
}

/**
 * Saved accounts that have connected to Claude at least once.
 * Also refreshes each stored snapshot from the live profile (plan upgrades, name changes…).
 */
function listConnectedAccounts() {
  const out = [];
  for (const account of getAccounts().filter((a) => !a.draft)) {
    const s = readAccountStatus(account);
    if (!s.everConnected) continue; // never connected -> not shown
    if (s.connected && JSON.stringify(snapshotOf(s)) !== JSON.stringify(account.profile)) {
      saveProfile(account.id, snapshotOf(s));
    }
    out.push({ ...s, lastActivation: getLastActivation(account.id) });
  }
  return out.sort((a, b) => Number(b.isActive) - Number(a.isActive)); // active account first
}

/** Save a draft only when it is logged in with a Claude account not already in the dashboard. */
function commitDraft(account) {
  const s = readAccountStatus(account);
  if (!s.connected) throw new Error('Chưa kết nối Claude — hãy đăng nhập trước khi lưu.');
  const dup = listConnectedAccounts().find((x) => x.accountUuid === s.accountUuid);
  if (dup) throw new Error(`Account ${s.email} đã có trong dashboard.`);
  return readAccountStatus(saveProfile(account.id, snapshotOf(s), { commit: true }));
}

// Collaborators that tests replace (no Windows Hello, no real processes, no console window)
const DEFAULT_DEPS = { verifyAuthentication, launchTerminal, sessionControl: undefined };

/**
 * `parts` = path segments after /api/accounts, e.g. ['acc-1', 'login', 'code'].
 * `deps` overrides DEFAULT_DEPS; `sessionControl` undefined = the real OS (claude-session-control.js).
 */
export async function handleAccountApi(req, res, parts, deps = {}) {
  const { verifyAuthentication: verifyStepUp, launchTerminal: openTerminal, sessionControl } = { ...DEFAULT_DEPS, ...deps };
  // GET /api/accounts (connected only) | POST /api/accounts (new draft for the connect popup)
  if (parts.length === 0) {
    if (req.method === 'GET') return sendJson(res, 200, listConnectedAccounts());
    if (req.method === 'POST') {
      const account = addDraftAccount();
      return sendJson(res, 200, { id: account.id, log: setupSecondaryConfigDir(account) });
    }
  }

  const account = getAccount(parts[0]);
  if (!account) return sendJson(res, 404, { error: 'Account not found' });
  const route = `${req.method} ${parts.slice(1).join('/')}`;

  switch (route) {
    case 'GET status':
      return sendJson(res, 200, readAccountStatus(account));
    // Draft lifecycle for the "connect account" popup
    case 'POST commit':
      if (!account.draft) throw new Error('Account đã được lưu');
      return sendJson(res, 200, commitDraft(account));
    case 'POST discard':
      cancelLogin(account.id);
      discardDraft(account.id);
      return sendJson(res, 200, { ok: true });
    // Sensitive: requires a fresh passkey assertion made for exactly this action + account
    case 'POST delete': {
      const { deleteDir, assertion } = await readBody(req);
      if (account.isActive) throw new Error('Không thể xóa account đang dùng. Chuyển sang account khác trước.');
      await verifyStepUp(assertion, `delete:${account.id}`);
      cancelLogin(account.id);
      if (deleteDir && readAccountStatus(account).loggedIn) await logout(account).catch(() => {}); // best effort
      // An old per-account dir may still hold conversations: keep them in ~/.claude (before unregistering)
      if (deleteDir) mergeLegacyAccountData();
      removeAccount(account.id);
      forgetActivation(account.id);
      if (deleteDir) deleteSecondaryConfigDir(account.vaultDir);
      return sendJson(res, 200, { ok: true, deletedDir: Boolean(deleteDir) });
    }
    // Real limits from Claude Code's own /usage (`?fresh=1` bypasses the short cache)
    case 'GET limits': {
      const fresh = new URL(req.url, 'http://localhost').searchParams.get('fresh') === '1';
      return sendJson(res, 200, await readUsageLimits(account, { fresh }));
    }
    // Token usage from session logs: all accounts share ~/.claude/projects, so it is machine-wide
    // and only served for the active account (a split per account is not recorded by Claude Code)
    case 'GET usage':
      if (!account.isActive) throw new Error('Token usage đọc từ ~/.claude, chỉ có ở account đang dùng.');
      return sendJson(res, 200, summarizeUsage(await scanUsageEntries(account.projectsDir)));
    // What a switch closes: every running Claude Code process (shown to the user before confirming)
    case 'GET switch-preview':
      return sendJson(res, 200, await previewSwitch(account.id, { sessionControl }));
    // Make this THE account of the machine: closes the confirmed Claude Code processes, then moves tokens
    case 'POST switch': {
      const { confirmedPids } = await readBody(req);
      if (!Array.isArray(confirmedPids)) throw new Error('Thiếu danh sách session đã xác nhận (xem trước khi switch).');
      try {
        const result = await switchToAccount(account.id, { confirmedPids, sessionControl });
        for (const a of getAccounts()) invalidateUsageLimits(a.id); // tokens moved between dirs
        return sendJson(res, 200, result);
      } catch (err) {
        if (err instanceof SessionsChangedError) return sendJson(res, 409, { error: err.message, sessions: err.sessions });
        throw err;
      }
    }
    // Send "Hi" so the account's usage window starts now (see claude-session-activator.js)
    case 'POST activate':
      if (!readAccountStatus(account).connected) throw new Error('Account chưa kết nối Claude.');
      try {
        return sendJson(res, 200, await activateSession(account));
      } finally {
        invalidateUsageLimits(account.id); // the session window may have just started
      }
    case 'POST terminal': {
      const body = await readBody(req);
      if (body.mode !== 'login' && !account.isActive) throw new Error('Chỉ mở Claude bằng account đang dùng. Bấm "Chuyển sang" trước.');
      return sendJson(res, 200, openTerminal(account, body.mode, body.cwd));
    }
    // Web login via official `claude auth login`
    case 'GET login':
      return sendJson(res, 200, getLoginStatus(account.id));
    case 'POST login':
      return sendJson(res, 200, startLogin(account, (await readBody(req)).email));
    case 'POST login/code':
      return sendJson(res, 200, submitLoginCode(account.id, (await readBody(req)).code));
    case 'POST login/cancel':
      cancelLogin(account.id);
      return sendJson(res, 200, { status: 'idle' });
    case 'POST logout':
      return sendJson(res, 200, { message: await logout(account) });
    default:
      return sendJson(res, 404, { error: 'Unknown endpoint' });
  }
}
