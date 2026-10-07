// Reads an account's real usage limits by running Claude Code's own `/usage` command
// (`claude -p "/usage"`): a local command, 0 tokens, ~2s. Data comes from Anthropic, so it
// covers claude.ai and other machines too. Cached briefly so page refreshes don't spawn claude.
import { runClaudePrint } from '../accounts/claude-print-runner.js';
import { parseUsageLimits } from './claude-usage-limits-parser.js';

const TIMEOUT_MS = 30_000;
const CACHE_MS = 90_000;
// No --disable-slash-commands here: /usage is itself a slash command
const ARGS = ['-p', '/usage', '--no-session-persistence', '--strict-mcp-config', '--setting-sources', '""'];

const cache = new Map(); // accountId -> { at, value }
const inFlight = new Map(); // accountId -> Promise (dedupe concurrent requests)

async function fetchLimits(account) {
  const fetchedAt = new Date().toISOString();
  try {
    const result = await runClaudePrint(account, ARGS, TIMEOUT_MS);
    const raw = String(result.result || '').trim();
    return { fetchedAt, raw, ...parseUsageLimits(raw) };
  } catch (err) {
    return { fetchedAt, error: err.message, limits: [] };
  }
}

/** `{ fetchedAt, limits, note, raw }` or `{ fetchedAt, error, limits: [] }`; `fresh` skips the cache. */
export async function readUsageLimits(account, { fresh = false } = {}) {
  const hit = cache.get(account.id);
  if (!fresh && hit && Date.now() - hit.at < CACHE_MS) return hit.value;
  if (inFlight.has(account.id)) return inFlight.get(account.id);
  const p = fetchLimits(account)
    .then((value) => {
      cache.set(account.id, { at: Date.now(), value });
      return value;
    })
    .finally(() => inFlight.delete(account.id));
  inFlight.set(account.id, p);
  return p;
}

/** Forget cached limits (after Activate, the session window has just changed). */
export function invalidateUsageLimits(accountId) {
  cache.delete(accountId);
}
