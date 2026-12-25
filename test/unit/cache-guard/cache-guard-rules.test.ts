// Cache guard rules (plans/07-cache-guard.md §3, rows 1–7): when a submitted prompt is blocked, and what the status line says.
// The rules are plain .mjs (they are copied into ~/.claude/hooks), so they are imported dynamically like the agent hooks.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const RULES = path.resolve(import.meta.dirname, '..', '..', '..', 'scripts', 'cache-guard', 'cache-guard-rules.mjs');
const rules = await import(pathToFileURL(RULES).href);

const NOW = 1_800_000_000;
const HOUR = 3600;
// Like the sample-app case: last activity 4 h ago on the 1 h TTL, 664K tokens to re-cache.
const cold = { ttl: '1h', expiresAt: NOW - 3 * HOUR, recacheTokens: 663_960, updatedAt: NOW - 4 * HOUR };
const warm = { ttl: '1h', expiresAt: NOW + 42 * 60, recacheTokens: 690_000, updatedAt: NOW - 18 * 60 };
const decide = (over: Record<string, unknown>) =>
  rules.decidePrompt({ snapshot: cold, lastBlock: null, prompt: 'continue', nowSec: NOW, ...over });

test('row 1: a warm cache lets the prompt through', () => {
  assert.equal(decide({ snapshot: warm }).action, 'allow');
});

test('row 2: cold and big blocks, and the warning says how long, which TTL, how much, and the ways out', () => {
  const d = decide({});
  assert.equal(d.action, 'block');
  for (const part of [
    'idle for 4 h',
    'lifetime (1h)',
    '~664K tokens',
    '/clear',
    '/compact',
    'send exactly this prompt again within 3 minutes',
  ]) {
    assert.ok(d.message.includes(part), `warning mentions "${part}":\n${d.message}`);
  }
  assert.deepEqual(d.block, { promptHash: rules.hashPrompt('continue'), at: NOW });
});

test('row 2: the cache counts as cold exactly at expires_at, and when Claude Code reported no expiry', () => {
  assert.equal(decide({ snapshot: { ...cold, expiresAt: NOW } }).action, 'block');
  assert.equal(decide({ snapshot: { ...cold, expiresAt: NOW + 1 } }).action, 'allow');
  assert.equal(decide({ snapshot: { ...cold, expiresAt: null } }).action, 'block');
});

test('row 3: cold but small, or nothing to re-cache right after a compaction, lets it through', () => {
  assert.equal(decide({ snapshot: { ...cold, recacheTokens: 99_999 } }).action, 'allow');
  assert.equal(decide({ snapshot: { ...cold, recacheTokens: 99_999 }, minTokens: 50_000 }).action, 'block');
  assert.equal(decide({ snapshot: { ...cold, recacheTokens: null } }).action, 'allow');
});

test('row 4: slash commands always go through (they are the way out: /clear, /compact)', () => {
  for (const prompt of ['/clear', '  /compact focus on the handoff', '/usage']) assert.equal(decide({ prompt }).action, 'allow');
});

test('row 5: without a snapshot (no documented data yet) the guard never blocks', () => {
  assert.equal(decide({ snapshot: null }).action, 'allow');
});

test('row 6: re-sending the same prompt within 3 minutes confirms it; another prompt or a late re-send is blocked again', () => {
  const lastBlock = { promptHash: rules.hashPrompt('continue'), at: NOW - 120 };
  assert.equal(decide({ lastBlock }).action, 'allow-confirmed');
  assert.equal(decide({ lastBlock, prompt: '  continue \n' }).action, 'allow-confirmed', 'same text, other spacing');
  assert.equal(decide({ lastBlock, prompt: 'hello' }).action, 'block');
  assert.equal(decide({ lastBlock: { ...lastBlock, at: NOW - 181 } }).action, 'block');
});

test('snapshot: only the documented prompt_cache fields, null when Claude Code has nothing usable', () => {
  const status = { prompt_cache: { warm: true, caching_observed: true, ttl: '1h', expires_at: NOW + 60, recache_tokens_if_cold: 45_000 } };
  assert.deepEqual(rules.snapshotFromStatus(status, NOW), { ttl: '1h', expiresAt: NOW + 60, recacheTokens: 45_000, updatedAt: NOW });
  assert.equal(rules.snapshotFromStatus({}, NOW), null, 'before the first API response');
  assert.equal(rules.snapshotFromStatus({ prompt_cache: { caching_observed: false } }, NOW), null, 'caching off or not reported');
  const odd = rules.snapshotFromStatus({ prompt_cache: { ttl: '2h', expires_at: 'soon', recache_tokens_if_cold: null } }, NOW);
  assert.deepEqual(odd, { ttl: null, expiresAt: null, recacheTokens: null, updatedAt: NOW });
});

test('row 7: the status line says warm with minutes left, near expiry, cold with the re-cache size, or no data', () => {
  const ESC = String.fromCharCode(27); // ANSI colour codes are stripped to compare the words
  const plain = (s: string) => s.replace(new RegExp(`${ESC}\\[\\d+m`, 'g'), '');
  assert.equal(plain(rules.cacheSegment(warm, NOW)), '● cache warm · 42 min left · 690K');
  assert.equal(plain(rules.cacheSegment({ ...warm, expiresAt: NOW + 200 }, NOW)), '◐ cache expires in 3 min · 690K');
  assert.equal(plain(rules.cacheSegment(cold, NOW)), '○ cache cold · next turn rewrites 664K');
  assert.equal(plain(rules.cacheSegment(null, NOW)), '· cache: no data yet');
  const line = plain(rules.statusLine({ model: { display_name: 'Opus' }, workspace: { current_dir: 'C:\\work\\sample-app' } }, warm, NOW));
  assert.equal(line, 'Opus · sample-app · ● cache warm · 42 min left · 690K');
});

test('durations read naturally', () => {
  assert.equal(rules.formatDuration(30), 'under 1 min');
  assert.equal(rules.formatDuration(45 * 60), '45 min');
  assert.equal(rules.formatDuration(2 * HOUR), '2 h');
  assert.equal(rules.formatDuration(3 * HOUR + 12 * 60 + 59), '3 h 12 min');
});
