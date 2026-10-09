// "Activate" an account: send one tiny prompt ("Hi") with the official `claude -p` so the
// account's usage window starts now, letting the user rotate accounts smoothly.
// Kept as cheap and side-effect free as possible: Haiku, no tools/MCP/skills/user settings,
// no saved transcript (so `claude --resume` / claude-switch never pick it up), run in the OS temp dir.
// The last activation per account is a fact we record ourselves (data/session-activations.json);
// no reset time is inferred from it (see README "Độ chính xác dữ liệu").
import fs from 'node:fs';
import path from 'node:path';
import { runClaudePrint } from './claude-print-runner.js';
import { DATA_DIR } from '../app-paths.js';
import { DomainError } from '../../src/domain/shared/domain-error.ts';

const ACTIVATIONS_FILE = path.join(DATA_DIR, 'session-activations.json');
const TIMEOUT_MS = 90_000;
const ARGS = ['-p', 'Hi', '--model', 'haiku', '--no-session-persistence',
  '--tools', '""', '--strict-mcp-config', '--disable-slash-commands', '--setting-sources', '""'];

const running = new Set(); // accountIds with an activation in flight

function readActivations() {
  try { return JSON.parse(fs.readFileSync(ACTIVATIONS_FILE, 'utf8')); } catch { return {}; }
}

function recordActivation(accountId, entry) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(ACTIVATIONS_FILE, JSON.stringify({ ...readActivations(), [accountId]: entry }, null, 2) + '\n');
}

/** Drop the record of a removed account (its id may be reused by a new account later). */
export function forgetActivation(accountId) {
  const all = readActivations();
  if (!(accountId in all)) return;
  delete all[accountId];
  fs.writeFileSync(ACTIVATIONS_FILE, JSON.stringify(all, null, 2) + '\n');
}

/** Last successful activation `{ at, model, reply }` of an account, or null. */
export function getLastActivation(accountId) {
  return readActivations()[accountId] || null;
}

/** Send "Hi" as this account. Resolves `{ at, model, reply }`; throws with Claude's message on failure. */
export async function activateSession(account) {
  if (running.has(account.id)) throw new DomainError('ACTIVATION_RUNNING');
  running.add(account.id);
  try {
    const result = await runClaudePrint(account, ARGS, TIMEOUT_MS);
    const entry = {
      at: new Date().toISOString(),
      model: Object.keys(result.modelUsage || {})[0] || 'haiku',
      reply: String(result.result || '').slice(0, 200),
    };
    recordActivation(account.id, entry);
    return entry;
  } finally {
    running.delete(account.id);
  }
}
