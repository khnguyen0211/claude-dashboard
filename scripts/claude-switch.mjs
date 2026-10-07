#!/usr/bin/env node
// Shell-agnostic core of `claude-switch` (the PowerShell wrapper claude-switch.ps1 calls it).
// Single-active-account model: switching changes THE account of the whole machine (every shell,
// IDE and new session uses ~/.claude), until the next switch. See lib/accounts/account-switch-service.js.
//
//   node claude-switch.mjs list                 accounts, "*" = active
//   node claude-switch.mjs emails               one email per line (tab completion)
//   node claude-switch.mjs switch <email|part>  close running sessions, make the account active
//   node claude-switch.mjs pick <dir>           session id to resume in <dir> (empty if none)
//
// Output is ASCII: Windows PowerShell 5.1 consoles mangle UTF-8 diacritics.
import { getAccounts } from '../lib/accounts/account-registry.js';
import { readAccountStatus } from '../lib/accounts/account-status-reader.js';
import { liveConfigPaths } from '../lib/accounts/claude-live-config.js';
import { findAccount, switchToAccount } from '../lib/accounts/account-switch-service.js';
import { pickLatestConversation } from '../lib/accounts/latest-conversation-picker.js';

const ascii = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
const say = (s) => console.log(ascii(s));

function list() {
  const accounts = getAccounts().filter((a) => !a.draft);
  if (!accounts.some((a) => a.isActive)) say('(no active account: ~/.claude is logged out or not in the dashboard)');
  for (const a of accounts) {
    const s = readAccountStatus(a);
    const state = a.isActive ? 'ACTIVE' : s.loggedIn ? 'ready' : 'logged out (reconnect on dashboard)';
    say(`${a.isActive ? '*' : ' '} ${String(s.email || a.profile?.email || a.id).padEnd(34)} ${state}`);
  }
}

async function main([cmd, ...rest]) {
  switch (cmd) {
    case 'list':
      return list();
    case 'emails':
      return getAccounts().filter((a) => !a.draft && a.profile?.email).forEach((a) => console.log(a.profile.email));
    case 'switch': {
      const target = findAccount(rest.find((r) => !r.startsWith('--')));
      const r = await switchToAccount(target.id, { stopRunning: !rest.includes('--no-stop'), log: say });
      say(r.changed ? `Switched the whole machine to ${target.profile?.email || target.id}` : `Already using ${target.profile?.email || target.id}`);
      return;
    }
    case 'pick':
      return console.log(pickLatestConversation(liveConfigPaths().projectsDir, rest[0] || process.cwd()) || '');
    default:
      say('Usage: claude-switch.mjs list | emails | switch <email> [--no-stop] | pick <dir>');
      process.exitCode = 2;
  }
}

main(process.argv.slice(2)).catch((err) => {
  console.error(ascii(err.message));
  process.exitCode = 1;
});
