// Cache guard rules (pure, no I/O): turn Claude Code's documented `prompt_cache` status-line data into a snapshot,
// decide whether a submitted prompt goes through, and word the status line and the warning (Vietnamese, owner-facing).
// Plan: plans/07-cache-guard.md. Only documented data decides (rule 11 tier A): no snapshot = allow.
// Source: code.claude.com/docs/en/statusline "Prompt cache fields" (Claude Code >= 2.1.251, checked with 2.1.310).
import { createHash } from 'node:crypto';

export const DEFAULT_MIN_TOKENS = 100_000; // smaller sessions re-cache cheaply: never worth a block
export const CONFIRM_WINDOW_SEC = 180; // re-submitting the same prompt within this window sends it anyway
export const NEAR_EXPIRY_SEC = 300; // the status line turns "sắp nguội" in the last 5 minutes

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

export const isCold = (snapshot, nowSec) => snapshot.expiresAt === null || nowSec >= snapshot.expiresAt;

export const hashPrompt = (prompt) => createHash('sha256').update(String(prompt).trim()).digest('hex');

/**
 * What to do with a submitted prompt.
 * @returns {{action: 'allow'} | {action: 'allow-confirmed'} | {action: 'block', message: string, block: {promptHash: string, at: number}}}
 */
export function decidePrompt({ snapshot, lastBlock, prompt, nowSec, minTokens = DEFAULT_MIN_TOKENS }) {
  const text = String(prompt ?? '').trim();
  if (text.startsWith('/')) return { action: 'allow' }; // /clear, /compact… are the way out, never in the way
  if (!snapshot || !isCold(snapshot, nowSec)) return { action: 'allow' };
  if (snapshot.recacheTokens === null || snapshot.recacheTokens < minTokens) return { action: 'allow' };

  const promptHash = hashPrompt(text);
  if (lastBlock && lastBlock.promptHash === promptHash && nowSec - lastBlock.at <= CONFIRM_WINDOW_SEC) {
    return { action: 'allow-confirmed' };
  }
  return { action: 'block', message: warningText(snapshot, nowSec), block: { promptHash, at: nowSec } };
}

/** "3 giờ 12 phút", "45 phút", "dưới 1 phút". */
export function formatDuration(seconds) {
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  if (minutes < 1) return 'dưới 1 phút';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return `${m} phút`;
  return m ? `${h} giờ ${m} phút` : `${h} giờ`;
}

export const formatTokens = (tokens) => (tokens >= 1000 ? `${Math.round(tokens / 1000).toLocaleString('en-US')}K` : `${tokens}`);

function idleText(snapshot, nowSec) {
  const ttlSec = TTL_SECONDS[snapshot.ttl];
  if (!ttlSec || snapshot.expiresAt === null) return 'Cache đã nguội.';
  return `Cache đã nguội: nghỉ ${formatDuration(nowSec - (snapshot.expiresAt - ttlSec))}, quá TTL ${snapshot.ttl}.`;
}

export function warningText(snapshot, nowSec) {
  return [
    `⚠ ${idleText(snapshot, nowSec)}`,
    `Gửi prompt này sẽ ghi lại ~${formatTokens(snapshot.recacheTokens)} token vào cache (một lượt như vậy từng ăn 14% hạn mức phiên).`,
    'Chọn một:',
    '  • /clear rồi bảo Claude đọc handoff: rẻ nhất nếu đã có handoff',
    '  • /compact: tóm tắt trước, các lượt sau nhẹ hơn',
    `  • Vẫn gửi: gửi lại đúng prompt này trong ${CONFIRM_WINDOW_SEC / 60} phút (phím ↑ rồi Enter)`,
  ].join('\n');
}

const ANSI = { green: '\x1b[32m', yellow: '\x1b[33m', red: '\x1b[31m', dim: '\x1b[2m', reset: '\x1b[0m' };
const paint = (color, text) => `${ANSI[color]}${text}${ANSI.reset}`;

/** The cache part of the status line. */
export function cacheSegment(snapshot, nowSec, minTokens = DEFAULT_MIN_TOKENS) {
  if (!snapshot) return paint('dim', '· cache: chưa có dữ liệu');
  const size = snapshot.recacheTokens === null ? '' : ` · ${formatTokens(snapshot.recacheTokens)}`;
  if (isCold(snapshot, nowSec)) {
    if (snapshot.recacheTokens === null) return paint('dim', '○ cache nguội');
    const color = snapshot.recacheTokens >= minTokens ? 'red' : 'dim';
    return paint(color, `○ cache nguội · lượt tới ghi lại ${formatTokens(snapshot.recacheTokens)}`);
  }
  const left = snapshot.expiresAt - nowSec;
  if (left <= NEAR_EXPIRY_SEC) return paint('yellow', `◐ cache sắp nguội · còn ${formatDuration(left)}${size}`);
  return paint('green', `● cache ấm · còn ${formatDuration(left)}${size}`);
}

/** Whole status line: model · folder · cache. */
export function statusLine(status, snapshot, nowSec, minTokens) {
  const dir = String(status?.workspace?.current_dir ?? status?.cwd ?? '');
  const folder = dir.split(/[\\/]/).filter(Boolean).pop() ?? '';
  const parts = [status?.model?.display_name, folder].filter(Boolean).map((p) => paint('dim', p));
  return [...parts, cacheSegment(snapshot, nowSec, minTokens)].join(paint('dim', ' · '));
}
