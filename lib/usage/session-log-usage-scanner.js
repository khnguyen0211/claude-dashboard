// Scans <configDir>/projects/**/*.jsonl and extracts per-message token usage.
// Results are cached per file (keyed by mtime + size) so repeat scans are cheap.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

const MAX_AGE_MS = 30 * 24 * 3600 * 1000; // ignore log files untouched for 30+ days
const fileCache = new Map(); // filePath -> { mtimeMs, size, entries }

/** Recursively list .jsonl files (includes subagent logs) modified within MAX_AGE_MS. */
async function listRecentJsonl(dir, cutoff, out = []) {
  let items;
  try {
    items = await fs.promises.readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const it of items) {
    const full = path.join(dir, it.name);
    if (it.isDirectory()) {
      await listRecentJsonl(full, cutoff, out);
    } else if (it.name.endsWith('.jsonl')) {
      const st = await fs.promises.stat(full).catch(() => null);
      if (st && st.mtimeMs >= cutoff) out.push({ file: full, mtimeMs: st.mtimeMs, size: st.size });
    }
  }
  return out;
}

/** Parse one assistant log line into a usage entry, or null if not applicable. */
export function parseUsageLine(line) {
  if (!line.includes('"usage"')) return null; // fast pre-filter
  let obj;
  try {
    obj = JSON.parse(line);
  } catch {
    return null;
  }
  const msg = obj.message;
  const u = msg?.usage;
  if (obj.type !== 'assistant' || !u || !obj.timestamp) return null;
  if (msg.model === '<synthetic>') return null; // generated locally by Claude Code, not an API response
  return {
    // Claude Code writes one line per content block, each repeating the same usage -> dedupe by this key
    key: `${msg.id || obj.uuid}:${obj.requestId || ''}`,
    ts: Date.parse(obj.timestamp),
    model: msg.model || 'unknown',
    sessionId: obj.sessionId || null,
    input: u.input_tokens || 0,
    output: u.output_tokens || 0,
    cacheWrite: u.cache_creation_input_tokens || 0,
    cacheRead: u.cache_read_input_tokens || 0,
  };
}

async function parseFile(file) {
  const entries = [];
  const rl = readline.createInterface({
    input: fs.createReadStream(file, { encoding: 'utf8' }),
    crlfDelay: Infinity,
  });
  for await (const line of rl) {
    const e = parseUsageLine(line);
    if (e) entries.push(e);
  }
  return entries;
}

/**
 * Returns deduplicated usage entries (sorted by time) for one projects dir.
 * Duplicate keys keep the last occurrence (final output token count).
 */
export async function scanUsageEntries(projectsDir) {
  const cutoff = Date.now() - MAX_AGE_MS;
  const files = await listRecentJsonl(projectsDir, cutoff);
  const byKey = new Map();

  for (const f of files) {
    let hit = fileCache.get(f.file);
    if (!hit || hit.mtimeMs !== f.mtimeMs || hit.size !== f.size) {
      hit = { mtimeMs: f.mtimeMs, size: f.size, entries: await parseFile(f.file) };
      fileCache.set(f.file, hit);
    }
    for (const e of hit.entries) byKey.set(e.key, e);
  }

  return [...byKey.values()].filter((e) => e.ts >= cutoff).sort((a, b) => a.ts - b.ts);
}
