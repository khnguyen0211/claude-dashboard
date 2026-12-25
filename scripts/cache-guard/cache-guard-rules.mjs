// Cache guard rules (pure, no I/O): turn Claude Code's documented `prompt_cache` status-line data into a snapshot,
// decide whether a submitted prompt goes through, and word the status line and the warning (English).
// Plan: plans/07-cache-guard.md. Only documented data decides (rule 11 tier A): no snapshot = allow.
// Source: code.claude.com/docs/en/statusline "Prompt cache fields" (Claude Code >= 2.1.251, checked with 2.1.310).
import { createHash } from 'node:crypto';

export const DEFAULT_MIN_TOKENS = 100_000; // smaller sessions re-cache cheaply: never worth a block
export const CONFIRM_WINDOW_SEC = 180; // re-submitting the same prompt within this window sends it anyway
export const NEAR_EXPIRY_SEC = 300; // the status line says "expires in" for the last 5 minutes

const TTL_SECONDS = { '5m': 300, '1h': 3600 };

/** The part of `prompt_cache` the guard needs, or null when Claude Code reported nothing usable yet. */
export function snapshotFromStatus(status, nowSec) {
  const cache = status?.prompt_cache;
  if (!cache || cache.caching_observed === false) return null;
  return {
    ttl: cache.ttl === '5m' || cache.ttl === '1h' ? cache.ttl : null,
    expiresAt: typeof cache.expires_at === 'number' ? cache.expires_at : null,
    recacheTokens: typeof cache.recache_tokens_if_cold === 'number' ? cache.recache_tokens_if_cold : null,
    updatedAt: nowSec,
  };
}

/**
 * The snapshot with the account whose cache it describes (plans/16 §3.2). A new expiry = a new response, so the account
 * signed in now; the same expiry = still the last response, whatever account the terminal uses since.
 */
export function withAccount(snapshot, saved, account) {
  const responded = snapshot.expiresAt !== null && snapshot.expiresAt !== (saved?.expiresAt ?? null);
  return { ...snapshot, account: (responded ? account : (saved?.account ?? account)) ?? null };
}

/**
 * What is known when a conversation starts again (SessionStart input): the last snapshot, with the size Claude Code now
 * reports for the next prompt. Nothing known, or neither a resume nor a copy = null (nothing to write).
 */
export function snapshotAtStart(snapshot, input) {
  if (!snapshot || (input?.source !== 'resume' && input?.source !== 'fork')) return null;
  return typeof input.context_tokens === 'number' ? { ...snapshot, recacheTokens: input.context_tokens } : snapshot;
}

/** The cache belongs to another account: caches are never shared between organizations (prompt-caching docs). */
export const isOtherAccount = (snapshot, account) => Boolean(snapshot.account && account && snapshot.account !== account);

/** Nothing left to reuse: expired, or another account's (`account` = the one signed in now; unknown = by time only). */
export const isCold = (snapshot, nowSec, account = null) =>
  isOtherAccount(snapshot, account) || snapshot.expiresAt === null || nowSec >= snapshot.expiresAt;

export const hashPrompt = (prompt) => createHash('sha256').update(String(prompt).trim()).digest('hex');

/**
 * What to do with a submitted prompt.
 * @returns {{action: 'allow'} | {action: 'allow-confirmed'} | {action: 'block', message: string, block: {promptHash: string, at: number}}}
 */
export function decidePrompt({ snapshot, lastBlock, prompt, nowSec, minTokens = DEFAULT_MIN_TOKENS, account = null }) {
  const text = String(prompt ?? '').trim();
  if (text.startsWith('/')) return { action: 'allow' }; // /clear, /compact… are the way out, never in the way
  if (!snapshot || !isCold(snapshot, nowSec, account)) return { action: 'allow' };
  if (snapshot.recacheTokens === null || snapshot.recacheTokens < minTokens) return { action: 'allow' };

  const promptHash = hashPrompt(text);
  if (lastBlock && lastBlock.promptHash === promptHash && nowSec - lastBlock.at <= CONFIRM_WINDOW_SEC) {
    return { action: 'allow-confirmed' };
  }
  return { action: 'block', message: warningText(snapshot, nowSec, account), block: { promptHash, at: nowSec } };
}

/** "3 h 12 min", "45 min", "under 1 min". */
export function formatDuration(seconds) {
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  if (minutes < 1) return 'under 1 min';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export const formatTokens = (tokens) => (tokens >= 1000 ? `${Math.round(tokens / 1000).toLocaleString('en-US')}K` : `${tokens}`);

function coldText(snapshot, nowSec, account) {
  if (isOtherAccount(snapshot, account))
    return 'This terminal uses another account than the last turn of the conversation: the cache of that account cannot be reused.';
  const ttlSec = TTL_SECONDS[snapshot.ttl];
  if (!ttlSec || snapshot.expiresAt === null) return 'The cache is cold.';
  return `The cache is cold: idle for ${formatDuration(nowSec - (snapshot.expiresAt - ttlSec))}, longer than its lifetime (${snapshot.ttl}).`;
}

export function warningText(snapshot, nowSec, account = null) {
  return [
    `⚠ ${coldText(snapshot, nowSec, account)}`,
    `Sending this prompt writes ~${formatTokens(snapshot.recacheTokens)} tokens to the cache again (one such turn once took 14% of a session limit).`,
    'Choose one:',
    '  • /clear, then ask Claude to read the handoff: cheapest, if there is one',
    '  • /compact: summarize first, the next turns get lighter',
    `  • Send anyway: send exactly this prompt again within ${CONFIRM_WINDOW_SEC / 60} minutes (↑ then Enter)`,
  ].join('\n');
}

const ANSI = { green: '\x1b[32m', yellow: '\x1b[33m', red: '\x1b[31m', dim: '\x1b[2m', reset: '\x1b[0m' };
const paint = (color, text) => `${ANSI[color]}${text}${ANSI.reset}`;

/** The cache part of the status line. */
export function cacheSegment(snapshot, nowSec, minTokens = DEFAULT_MIN_TOKENS, account = null) {
  if (!snapshot) return paint('dim', '· cache: no data yet');
  const size = snapshot.recacheTokens === null ? '' : ` · ${formatTokens(snapshot.recacheTokens)}`;
  if (isCold(snapshot, nowSec, account)) {
    const why = isOtherAccount(snapshot, account) ? ' · other account' : '';
    if (snapshot.recacheTokens === null) return paint('dim', `○ cache cold${why}`);
    const color = snapshot.recacheTokens >= minTokens ? 'red' : 'dim';
    return paint(color, `○ cache cold${why} · next turn rewrites ${formatTokens(snapshot.recacheTokens)}`);
  }
  const left = snapshot.expiresAt - nowSec;
  if (left <= NEAR_EXPIRY_SEC) return paint('yellow', `◐ cache expires in ${formatDuration(left)}${size}`);
  return paint('green', `● cache warm · ${formatDuration(left)} left${size}`);
}

/** Whole status line: model · folder · cache. */
export function statusLine(status, snapshot, nowSec, minTokens, account = null) {
  const dir = String(status?.workspace?.current_dir ?? status?.cwd ?? '');
  const folder = dir.split(/[\\/]/).filter(Boolean).pop() ?? '';
  const parts = [status?.model?.display_name, folder].filter(Boolean).map((p) => paint('dim', p));
  return [...parts, cacheSegment(snapshot, nowSec, minTokens, account)].join(paint('dim', ' · '));
}
