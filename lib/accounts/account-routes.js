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
    out.push(s);
  }
  return out;
}

/** Save a draft only when it is logged in with a Claude account not already in the dashboard. */
function commitDraft(account) {
  const s = readAccountStatus(account);
  if (!s.connected) throw new Error('Chưa kết nối Claude — hãy đăng nhập trước khi lưu.');
  const dup = listConnectedAccounts().find((x) => x.accountUuid === s.accountUuid);
  if (dup) throw new Error(`Account ${s.email} đã có trong dashboard.`);
  return readAccountStatus(saveProfile(account.id, snapshotOf(s), { commit: true }));
}

/** `parts` = path segments after /api/accounts, e.g. ['acc-1', 'login', 'code']. */
export async function handleAccountApi(req, res, parts) {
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
      if (account.isDefault) throw new Error('Không thể xóa account mặc định (~/.claude)');
      await verifyAuthentication(assertion, `delete:${account.id}`);
      cancelLogin(account.id);
      if (deleteDir && readAccountStatus(account).loggedIn) await logout(account).catch(() => {}); // best effort
      removeAccount(account.id);
      if (deleteDir) deleteSecondaryConfigDir(account.configDir);
      return sendJson(res, 200, { ok: true, deletedDir: Boolean(deleteDir) });
    }
    case 'GET usage':
      return sendJson(res, 200, summarizeUsage(await scanUsageEntries(account.projectsDir)));
    case 'POST terminal': {
      const body = await readBody(req);
      return sendJson(res, 200, launchTerminal(account, body.mode, body.cwd));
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
