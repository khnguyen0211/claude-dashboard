// Reads an account's real usage limits by running Claude Code's own `/usage` command
// (`claude -p "/usage"`): a local command, 0 tokens, ~2s. Data comes from Anthropic, so it
// covers claude.ai and other machines too. Successful results are cached briefly so page
// refreshes don't spawn claude; errors are not cached (e.g. "switch in progress" must clear at once).
import { runClaudePrint } from '../accounts/claude-print-runner.js';
import { parseUsageLimits } from './claude-usage-limits-parser.js';
import { DomainError } from '../../src/domain/shared/domain-error.ts';
import { formatErrorVi } from '../../src/i18n/format-error.ts';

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
  #logUnexpected;
  #cache = new Map(); // accountId -> { at, value }
  #inFlight = new Map(); // accountId -> Promise (dedupe concurrent requests)

  /** `logUnexpected` receives errors that are bugs (not a Claude answer, timeout or switch in progress). */
  constructor({ runUsage = runUsageCommand, now = Date.now, cacheMs = CACHE_MS, logUnexpected = (err) => console.error('[usage limits]', err) } = {}) {
    this.#runUsage = runUsage;
    this.#now = now;
    this.#cacheMs = cacheMs;
    this.#logUnexpected = logUnexpected;
  }

  /** `{ fetchedAt, limits, note, raw }` or `{ fetchedAt, error, code, limits: [] }`; `fresh` skips the cache. */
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
      if (!DomainError.is(err)) this.#logUnexpected(err);
      return { fetchedAt, error: formatErrorVi(err), code: DomainError.is(err) ? err.code : 'INTERNAL', limits: [] };
    }
  }
}

const defaultReader = new UsageLimitsReader();
export const readUsageLimits = (account, options) => defaultReader.read(account, options);
export const invalidateUsageLimits = (accountId) => defaultReader.invalidate(accountId);
