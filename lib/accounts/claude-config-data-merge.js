// One-time merge of a former per-account config dir (~/.claude-acc-N, from before the
// single-active-account model) into the live ~/.claude, so no conversation, checkpoint, memory,
// prompt history or folder trust is lost. Never deletes or overwrites anything that is not a
// strict prefix of the incoming data. Junctions inside the old dir (skills, hooks…) are skipped.
//   projects/<slug>/*.jsonl   transcripts: copy; same id -> keep the longer one if one is a prefix
//                             of the other, otherwise keep ours and park theirs as *.from-<label>
//   projects/<slug>/memory    auto memory: mergeMemoryDirs (keeps both on conflict)
//   file-history, session-env, paste-cache, other files: copy missing, park differing as *.from-<label>
//   history.jsonl             prompt history: union of lines, sorted by timestamp
//   .claude.json              projects map (trust, allowed tools, project MCP) + user MCP servers
import fs from 'node:fs';
import path from 'node:path';
import { mergeMemoryDirs } from '../memory/project-memory-merge.js';
import { pathKey } from '../memory/claude-project-paths.js';
import { DomainError } from '../../src/domain/shared/domain-error.ts';
import { readJsonOrNull, writeJsonAtomic } from '../../src/infrastructure/persistence/json-file.ts';

const MERGED_DIRS = ['projects', 'file-history', 'session-env', 'paste-cache'];

function copyKeepingTime(src, dst) {
  fs.copyFileSync(src, dst);
  const { atime, mtime } = fs.statSync(src);
  fs.utimesSync(dst, atime, mtime); // conversation pickers sort by mtime
}

function mergeFile(src, dst, label, summary) {
  if (!fs.existsSync(dst)) {
    copyKeepingTime(src, dst);
    return summary.copied++;
  }
  const a = fs.readFileSync(src);
  const b = fs.readFileSync(dst);
  if (a.equals(b)) return summary.identical++;
  if (src.endsWith('.jsonl')) {
    if (a.length > b.length && a.subarray(0, b.length).equals(b)) { // ours is older: take theirs
      copyKeepingTime(src, dst);
      return summary.replacedWithLonger++;
    }
    if (b.length > a.length && b.subarray(0, a.length).equals(a)) return summary.identical++;
  }
  copyKeepingTime(src, `${dst}.from-${label}`); // diverged: keep both, Claude ignores the parked one
  summary.parked.push(path.relative(path.dirname(path.dirname(dst)), dst));
}

function mergeTree(srcDir, dstDir, label, summary) {
  fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const src = path.join(srcDir, entry.name);
    const dst = path.join(dstDir, entry.name);
    if (entry.isSymbolicLink()) continue; // junction into ~/.claude itself
    if (entry.isDirectory()) {
      if (entry.name === 'memory' && path.basename(path.dirname(srcDir)) === 'projects') {
        summary.memory.push(mergeMemoryDirs([{ dir: src, label }], dst));
      } else {
        mergeTree(src, dst, label, summary);
      }
    } else if (entry.isFile()) {
      mergeFile(src, dst, label, summary);
    }
  }
}

/** Prompt history (↑ in the prompt): union of both files, ordered by timestamp. */
function mergeHistory(srcFile, dstFile) {
  if (!fs.existsSync(srcFile)) return 0;
  const lines = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean) : []);
  const have = lines(dstFile);
  const known = new Set(have);
  const added = lines(srcFile).filter((l) => !known.has(l));
  if (!added.length) return 0;
  const ts = (l) => { try { return JSON.parse(l).timestamp || 0; } catch { return 0; } };
  const all = [...have, ...added].map((l, i) => ({ l, i, t: ts(l) })).sort((x, y) => x.t - y.t || x.i - y.i);
  fs.writeFileSync(dstFile, all.map((x) => x.l).join('\n') + '\n');
  return added.length;
}

/** Folder trust / per-project settings and user-scope MCP servers from the old state file. */
function mergeState(srcStateFile, dstStateFile) {
  const src = readJsonOrNull(srcStateFile);
  if (!src) return { projects: 0, trusted: 0, mcpServers: 0 };
  const dst = fs.existsSync(dstStateFile) ? readJsonOrNull(dstStateFile) : {};
  if (!dst) throw new DomainError('STATE_FILE_UNREADABLE', { file: dstStateFile });
  const out = { projects: 0, trusted: 0, mcpServers: 0 };
  dst.projects ||= {};
  for (const [key, entry] of Object.entries(src.projects || {})) {
    const existing = Object.keys(dst.projects).find((k) => pathKey(k) === pathKey(key));
    if (!existing) {
      dst.projects[key] = entry;
      out.projects++;
    } else if (entry.hasTrustDialogAccepted && !dst.projects[existing].hasTrustDialogAccepted) {
      dst.projects[existing].hasTrustDialogAccepted = true;
      out.trusted++;
    }
  }
  for (const [name, server] of Object.entries(src.mcpServers || {})) {
    dst.mcpServers ||= {};
    if (!(name in dst.mcpServers)) {
      dst.mcpServers[name] = server;
      out.mcpServers++;
    }
  }
  if (out.projects || out.trusted || out.mcpServers) writeJsonAtomic(dstStateFile, dst);
  return out;
}

/** @returns summary for display; `label` is a short safe name (account id) used in parked file names. */
export function mergeAccountDataIntoLive({ vaultDir, live, label }) {
  const summary = { copied: 0, identical: 0, replacedWithLonger: 0, parked: [], memory: [], historyLines: 0, state: null };
  for (const name of MERGED_DIRS) {
    const src = path.join(vaultDir, name);
    if (fs.existsSync(src) && !fs.lstatSync(src).isSymbolicLink()) mergeTree(src, path.join(live.dir, name), label, summary);
  }
  summary.historyLines = mergeHistory(path.join(vaultDir, 'history.jsonl'), path.join(live.dir, 'history.jsonl'));
  summary.state = mergeState(path.join(vaultDir, '.claude.json'), live.stateFile);
  return summary;
}
