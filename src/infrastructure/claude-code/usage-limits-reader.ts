// An account's real usage limits from Claude Code's own `/usage` (0 tokens, ~2s). Data comes from
// Anthropic, so it covers claude.ai and other machines too. Successful results are cached briefly
// so page refreshes don't spawn claude, and concurrent requests share one run. Errors are NOT
// cached (e.g. "switch in progress" must clear at once) and are returned as data for the UI.
import { DomainError } from '../../domain/shared/domain-error.ts';
import type { ErrorCode } from '../../domain/shared/error-codes.ts';
import { formatErrorVi } from '../../i18n/format-error.ts';
import { parseUsageLimits, type UsageLimit } from './usage-text-parser.ts';

const CACHE_MS = 90_000;

export type UsageLimitsReport =
  | { readonly fetchedAt: string; readonly raw: string; readonly limits: UsageLimit[]; readonly note: string }
  | { readonly fetchedAt: string; readonly error: string; readonly code: ErrorCode | 'INTERNAL'; readonly limits: [] };

export interface UsageLimitsReaderOptions<A extends { readonly id: string }> {
  /** Claude Code's `/usage` text for the account. */
  readonly readUsageText: (account: A) => Promise<string>;
  readonly now?: () => number;
  readonly cacheMs?: number;
  /** Receives errors that are bugs (not a Claude answer, timeout or switch in progress). */
  readonly logUnexpected?: (err: unknown) => void;
}

export class UsageLimitsReader<A extends { readonly id: string }> {
  readonly #readUsageText: (account: A) => Promise<string>;
  readonly #now: () => number;
  readonly #cacheMs: number;
  readonly #logUnexpected: (err: unknown) => void;
  readonly #cache = new Map<string, { at: number; value: UsageLimitsReport }>();
  readonly #inFlight = new Map<string, Promise<UsageLimitsReport>>();

  constructor({
    readUsageText,
    now = Date.now,
    cacheMs = CACHE_MS,
    logUnexpected = (err) => console.error('[usage limits]', err),
  }: UsageLimitsReaderOptions<A>) {
    this.#readUsageText = readUsageText;
    this.#now = now;
    this.#cacheMs = cacheMs;
    this.#logUnexpected = logUnexpected;
  }

  /** `fresh` skips the cache. */
  read(account: A, { fresh = false }: { fresh?: boolean } = {}): Promise<UsageLimitsReport> {
    const hit = this.#cache.get(account.id);
    if (!fresh && hit && this.#now() - hit.at < this.#cacheMs) return Promise.resolve(hit.value);
    const running = this.#inFlight.get(account.id);
    if (running) return running;
    const pending = this.#fetch(account).finally(() => this.#inFlight.delete(account.id));
    this.#inFlight.set(account.id, pending);
    return pending;
  }

  /** Forget cached limits (after a switch or an activation, the windows have just changed). */
  invalidate(accountId: string): void {
    this.#cache.delete(accountId);
  }

  async #fetch(account: A): Promise<UsageLimitsReport> {
    const fetchedAt = new Date(this.#now()).toISOString();
    try {
      const raw = await this.#readUsageText(account);
      const value: UsageLimitsReport = { fetchedAt, raw, ...parseUsageLimits(raw, this.#now()) };
      this.#cache.set(account.id, { at: this.#now(), value });
      return value;
    } catch (err) {
      if (!DomainError.is(err)) this.#logUnexpected(err);
      return { fetchedAt, error: formatErrorVi(err), code: DomainError.is(err) ? err.code : 'INTERNAL', limits: [] };
    }
  }
}
