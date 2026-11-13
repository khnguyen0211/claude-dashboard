#!/usr/bin/env node
// Usage report for ONE Claude Code session transcript (~/.claude/projects/<folder>/<session-id>.jsonl).
// Prints every turn (your prompt -> the API requests it caused), its cache write / cache read / output
// tokens, a list-price estimate, and every "cold" request (cache miss) with the idle gap before it.
//
//   node learning/tools/session-usage-report.mjs <transcript.jsonl> [--requests]
//
// --requests also prints one line per API request.
// The JSONL format is NOT documented by Claude Code and may change: this reads it best-effort and only
// for learning. Verified against Claude Code v2.1.310. Prices: platform.claude.com pricing page (USD / MTok).
import fs from 'node:fs';

const PRICES = {
  'claude-opus-5-5': { input: 4, write5m: 5, write1h: 8, read: 0.2, output: 20 },
  'claude-sonnet-5-5': { input: 2, write5m: 2.5, write1h: 4, read: 0.1, output: 10 },
  'claude-fable-5-1': { input: 10, write5m: 12.5, write1h: 20, read: 0.25, output: 50 },
};
const COLD_MIN_WRITE = 50_000; // a request that writes this much while reading little is a cache rebuild

const [file, ...flags] = process.argv.slice(2);
if (!file) {
  console.error('usage: node session-usage-report.mjs <transcript.jsonl> [--requests]');
  process.exit(1);
}
const showRequests = flags.includes('--requests');

const lines = fs
  .readFileSync(file, 'utf8')
  .split('\n')
  .filter(Boolean)
  .map((line) => {
    try {
      return JSON.parse(line);
    } catch {
      return null;
    }
  })
  .filter(Boolean);

// A turn starts with a prompt typed by a person (string content or a text block, not a tool result).
function promptText(entry) {
  if (entry.type !== 'user' || entry.isMeta || entry.isSidechain) return null;
  const content = entry.message?.content;
  if (typeof content === 'string') return content.startsWith('<') ? null : content;
  if (Array.isArray(content) && !content.some((b) => b.type === 'tool_result')) {
    const text = content.find((b) => b.type === 'text')?.text;
    return text && !text.startsWith('<') ? text : null;
  }
  return null;
}

function costOf(model, u) {
  const p = PRICES[model];
  if (!p) return null;
  const write1h = u.cache_creation?.ephemeral_1h_input_tokens ?? 0;
  const write5m = (u.cache_creation_input_tokens ?? 0) - write1h;
  return (
    ((u.input_tokens ?? 0) * p.input +
      write5m * p.write5m +
      write1h * p.write1h +
      (u.cache_read_input_tokens ?? 0) * p.read +
      (u.output_tokens ?? 0) * p.output) /
    1e6
  );
}

const turns = [];
const requests = [];
const seen = new Set();
let lastRequestAt = null;
for (const entry of lines) {
  const prompt = promptText(entry);
  if (prompt) turns.push({ at: entry.timestamp, prompt, requests: [] });
  if (entry.type !== 'assistant' || entry.isSidechain) continue;
  const msg = entry.message ?? {};
  // One API response is split over several lines (thinking, text, each tool call): count it once.
  if (!msg.id || seen.has(msg.id) || msg.model === '<synthetic>' || !msg.usage) continue;
  seen.add(msg.id);
  const u = msg.usage;
  const at = new Date(entry.timestamp);
  const req = {
    at: entry.timestamp,
    model: msg.model,
    write: u.cache_creation_input_tokens ?? 0,
    read: u.cache_read_input_tokens ?? 0,
    output: u.output_tokens ?? 0,
    cost: costOf(msg.model, u),
    gapMin: lastRequestAt ? (at - lastRequestAt) / 60000 : null,
  };
  lastRequestAt = at;
  requests.push(req);
  turns.at(-1)?.requests.push(req);
}

const k = (n) => `${Math.round(n / 1000).toLocaleString('en-US')}k`.padStart(8);
const usd = (n) => (n === null ? '     n/a' : `$${n.toFixed(2)}`.padStart(8));
const sum = (list, key) => list.reduce((s, r) => s + (r[key] ?? 0), 0);
const local = (iso) => new Date(iso).toLocaleString('sv-SE').slice(0, 16);

console.log(`Session: ${file}`);
console.log(`Turns: ${turns.length} | API requests: ${requests.length} | models: ${[...new Set(requests.map((r) => r.model))].join(', ')}`);
console.log(`Total: write ${k(sum(requests, 'write'))} | read ${k(sum(requests, 'read'))} | output ${k(sum(requests, 'output'))} | ~${usd(sum(requests, 'cost')).trim()} at list price\n`);

console.log('TURNS (local time)       reqs    write     read   output     cost  prompt');
for (const t of turns) {
  if (!t.requests.length) continue;
  const text = t.prompt.replace(/\s+/g, ' ').slice(0, 48);
  console.log(
    `${local(t.at)}  ${String(t.requests.length).padStart(4)} ${k(sum(t.requests, 'write'))} ${k(sum(t.requests, 'read'))} ${k(sum(t.requests, 'output'))} ${usd(sum(t.requests, 'cost'))}  ${text}`,
  );
  if (showRequests) {
    for (const r of t.requests) console.log(`   ${local(r.at)}       ${k(r.write)} ${k(r.read)} ${k(r.output)} ${usd(r.cost)}`);
  }
}

const cold = requests.filter((r) => r.write >= COLD_MIN_WRITE && r.read < r.write);
console.log(`\nCOLD REQUESTS (cache rebuilt: write >= ${COLD_MIN_WRITE / 1000}k and write > read): ${cold.length}`);
for (const r of cold) {
  const gap = r.gapMin === null ? 'first request' : `${Math.round(r.gapMin)} min after the previous request`;
  console.log(`${local(r.at)}  write ${k(r.write).trim()} read ${k(r.read).trim()} ${usd(r.cost).trim()}  (${gap})`);
}
console.log(`\nRebuild cost: ~${usd(sum(cold, 'cost')).trim()} of ~${usd(sum(requests, 'cost')).trim()} for the session.`);
