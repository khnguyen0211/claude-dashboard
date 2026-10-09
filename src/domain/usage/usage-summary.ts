// Turns raw usage entries (one per API response, from Claude Code session logs) into summaries:
// today, last 7d / 30d, daily series, per-model breakdown. Pure.
//
// Only sums numbers the API reported: no estimates. Deliberately NOT computed here: subscription
// rate-limit windows (5h / weekly). Local logs only see Claude Code on this machine, not claude.ai
// or other devices, so any window/reset inferred from them can be wrong.
const DAY = 24 * 3600 * 1000;

/** One API response's token usage, as reported in a transcript. */
export interface TokenUsageEntry {
  /** Dedupe key: message id + request id. */
  readonly key: string;
  readonly ts: number;
  readonly model: string;
  readonly sessionId: string | null;
  readonly input: number;
  readonly output: number;
  readonly cacheWrite: number;
  readonly cacheRead: number;
}

export interface TokenUsageTotals {
  readonly input: number;
  readonly output: number;
  readonly cacheWrite: number;
  readonly cacheRead: number;
  /** input + output + cache write: a display total, not an Anthropic metric. */
  readonly excludingCacheRead: number;
  readonly apiResponses: number;
  readonly sessions: number;
}

export interface TokenUsageSummary {
  readonly generatedAt: number;
  /** Real data range: Claude Code deletes old session logs (default ~30 days). */
  readonly firstActivity: number | null;
  readonly lastActivity: number | null;
  readonly windows: { readonly today: TokenUsageTotals; readonly last7d: TokenUsageTotals; readonly last30d: TokenUsageTotals };
  readonly daily: ReadonlyArray<TokenUsageTotals & { readonly date: string }>;
  readonly byModel7d: ReadonlyArray<TokenUsageTotals & { readonly model: string }>;
}

class Bucket {
  input = 0;
  output = 0;
  cacheWrite = 0;
  cacheRead = 0;
  apiResponses = 0;
  readonly sessions = new Set<string>();

  add(e: TokenUsageEntry): void {
    this.input += e.input;
    this.output += e.output;
    this.cacheWrite += e.cacheWrite;
    this.cacheRead += e.cacheRead;
    this.apiResponses += 1;
    if (e.sessionId) this.sessions.add(e.sessionId);
  }

  totals(): TokenUsageTotals {
    return {
      input: this.input,
      output: this.output,
      cacheWrite: this.cacheWrite,
      cacheRead: this.cacheRead,
      excludingCacheRead: this.input + this.output + this.cacheWrite,
      apiResponses: this.apiResponses,
      sessions: this.sessions.size,
    };
  }
}

export function localDateKey(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** @param entries usage entries sorted by `ts` ascending (see transcript-usage-reader). */
export function summarizeUsage(entries: readonly TokenUsageEntry[], now = Date.now(), dailyDays = 14): TokenUsageSummary {
  const startOfToday = new Date(now).setHours(0, 0, 0, 0);
  const windows = { today: new Bucket(), last7d: new Bucket(), last30d: new Bucket() };
  const daily = new Map<string, Bucket>();
  const byModel = new Map<string, Bucket>();
  for (let i = dailyDays - 1; i >= 0; i--) daily.set(localDateKey(startOfToday - i * DAY), new Bucket());

  for (const e of entries) {
    if (e.ts < now - 30 * DAY) continue;
    windows.last30d.add(e);
    if (e.ts >= now - 7 * DAY) {
      windows.last7d.add(e);
      if (!byModel.has(e.model)) byModel.set(e.model, new Bucket());
      byModel.get(e.model)?.add(e);
    }
    if (e.ts >= startOfToday) windows.today.add(e);
    daily.get(localDateKey(e.ts))?.add(e);
  }

  return {
    generatedAt: now,
    firstActivity: entries[0]?.ts ?? null,
    lastActivity: entries.at(-1)?.ts ?? null,
    windows: { today: windows.today.totals(), last7d: windows.last7d.totals(), last30d: windows.last30d.totals() },
    daily: [...daily.entries()].map(([date, b]) => ({ date, ...b.totals() })),
    byModel7d: [...byModel.entries()]
      .map(([model, b]) => ({ model, ...b.totals() }))
      .sort((a, b) => b.excludingCacheRead - a.excludingCacheRead),
  };
}
