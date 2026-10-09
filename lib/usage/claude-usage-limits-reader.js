// Reads an account's real usage limits by running Claude Code's own `/usage` command
// (`claude -p "/usage"`): a local command, 0 tokens, ~2s. Data comes from Anthropic, so it
// covers claude.ai and other machines too. Successful results are cached briefly so page
// refreshes don't spawn claude; errors are not cached (e.g. "switch in progress" must clear at once).
import { runClaudePrint } from '../accounts/claude-print-runner.js';
import { parseUsageLimits } from './claude-usage-limits-parser.js';

const TIMEOUT_MS = 30_000;
const CACHE_MS = 90_000;
// No --disable-slash-commands here: /usage is itself a slash command
const ARGS = ['-p', '/usage', '--no-session-persistence', '--strict-mcp-config', '--setting-sources', '""'];

/** Default source: Claude Code's `/usage` text for the account. */
async function runUsageCommand(account) {
  const result = await runClaudePrint(account, ARGS, TIMEOUT_MS);
  return String(result.result || '').trim();
}

export class UsageLimitsReader {
  #runUsage;
  #now;
  #cacheMs;
  #cache = new Map(); // accountId -> { at, value }
  #inFlight = new Map(); // accountId -> Promise (dedupe concurrent requests)

  constructor({ runUsage = runUsageCommand, now = Date.now, cacheMs = CACHE_MS } = {}) {
    this.#runUsage = runUsage;
    this.#now = now;
    this.#cacheMs = cacheMs;
  }

  /** `{ fetchedAt, limits, note, raw }` or `{ fetchedAt, error, limits: [] }`; `fresh` skips the cache. */
  read(account, { fresh = false } = {}) {
    const hit = this.#cache.get(account.id);
    if (!fresh && hit && this.#now() - hit.at < this.#cacheMs) return Promise.resolve(hit.value);
    if (this.#inFlight.has(account.id)) return this.#inFlight.get(account.id);
    const pending = this.#fetch(account).finally(() => this.#inFlight.delete(account.id));
    this.#inFlight.set(account.id, pending);
    return pending;
  }

  /** Forget cached limits (after a switch or an activation, the windows have just changed). */
  invalidate(accountId) {
    this.#cache.delete(accountId);
  }

  async #fetch(account) {
    const fetchedAt = new Date(this.#now()).toISOString();
    try {
      const raw = await this.#runUsage(account);
      const value = { fetchedAt, raw, ...parseUsageLimits(raw, this.#now()) };
      this.#cache.set(account.id, { at: this.#now(), value });
      return value;
    } catch (err) {
      return { fetchedAt, error: err.message, limits: [] };
    }
  }
}

const defaultReader = new UsageLimitsReader();
export const readUsageLimits = (account, options) => defaultReader.read(account, options);
export const invalidateUsageLimits = (accountId) => defaultReader.invalidate(accountId);
