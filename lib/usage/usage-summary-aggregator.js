// Turns raw usage entries (one per API response, from Claude Code session logs) into
// summaries: today, last 7d / 30d, daily series, per-model breakdown.
//
// Only sums numbers the API reported — no estimates. Deliberately NOT computed here:
// subscription rate-limit windows (5h / weekly). Local logs only see Claude Code on this
// machine, not claude.ai or other devices, so any window/reset inferred from them can be wrong.
const DAY = 24 * 3600 * 1000;

function emptyBucket() {
  return { input: 0, output: 0, cacheWrite: 0, cacheRead: 0, apiResponses: 0, sessions: new Set() };
}

function add(bucket, e) {
  bucket.input += e.input;
  bucket.output += e.output;
  bucket.cacheWrite += e.cacheWrite;
  bucket.cacheRead += e.cacheRead;
  bucket.apiResponses += 1;
  if (e.sessionId) bucket.sessions.add(e.sessionId);
}

/** Serialize a bucket. `excludingCacheRead` = input + output + cache write (a display total, not an Anthropic metric). */
function finalize(b) {
  return {
    input: b.input,
    output: b.output,
    cacheWrite: b.cacheWrite,
    cacheRead: b.cacheRead,
    excludingCacheRead: b.input + b.output + b.cacheWrite,
    apiResponses: b.apiResponses,
    sessions: b.sessions.size,
  };
}

export function localDateKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** @param entries usage entries sorted by `ts` ascending (see session-log-usage-scanner). */
export function summarizeUsage(entries, now = Date.now(), dailyDays = 14) {
  const startOfToday = new Date(now).setHours(0, 0, 0, 0);
  const windows = { today: emptyBucket(), last7d: emptyBucket(), last30d: emptyBucket() };
  const daily = new Map();
  const byModel = new Map();

  for (let i = dailyDays - 1; i >= 0; i--) daily.set(localDateKey(startOfToday - i * DAY), emptyBucket());

  for (const e of entries) {
    if (e.ts < now - 30 * DAY) continue;
    add(windows.last30d, e);
    if (e.ts >= now - 7 * DAY) {
      add(windows.last7d, e);
      if (!byModel.has(e.model)) byModel.set(e.model, emptyBucket());
      add(byModel.get(e.model), e);
    }
    if (e.ts >= startOfToday) add(windows.today, e);
    const dk = localDateKey(e.ts);
    if (daily.has(dk)) add(daily.get(dk), e);
  }

  return {
    generatedAt: now,
    // Real data range: Claude Code deletes old session logs (default ~30 days)
    firstActivity: entries.length ? entries[0].ts : null,
    lastActivity: entries.length ? entries[entries.length - 1].ts : null,
    windows: Object.fromEntries(Object.entries(windows).map(([k, v]) => [k, finalize(v)])),
    daily: [...daily.entries()].map(([date, b]) => ({ date, ...finalize(b) })),
    byModel7d: [...byModel.entries()]
      .map(([model, b]) => ({ model, ...finalize(b) }))
      .sort((a, b) => b.excludingCacheRead - a.excludingCacheRead),
  };
}
