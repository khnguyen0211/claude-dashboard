// One-time merge of an account folder from before the single-active-account model (~/.claude-acc-N
// with its own projects/, history…) into the live ~/.claude, so no conversation, checkpoint, memory,
// prompt history or folder trust is lost. Nothing is deleted or overwritten unless it is a strict
// prefix of the incoming data. Junctions inside the old folder (skills, hooks…) are skipped.
//   projects/<slug>/*.jsonl   transcripts: copy; same id -> keep the longer one if one is a prefix of
//                             the other, otherwise keep ours and park theirs as *.from-<label>
//   projects/<slug>/memory    auto memory: mergeMemoryDirs (keeps both on conflict)
//   file-history, session-env, paste-cache, other files: copy missing, park differing ones
//   history.jsonl             prompt history: union of lines, sorted by timestamp
//   .claude.json              projects map (trust, allowed tools, project MCP) + user MCP servers
import fs from 'node:fs';
import path from 'node:path';
import type { ClaudeConfigLocation } from '../../application/ports/claude-config-location.ts';
import type { LegacyConfigMerge, LegacyMergeResult, LegacyVault } from '../../application/ports/legacy-config-merge.ts';
import { DomainError } from '../../domain/shared/domain-error.ts';
import { readJsonOrNull, writeJsonAtomic } from '../persistence/json-file.ts';
import { pathKey } from '../system/path-key.ts';
import { mergeMemoryDirs, type MemoryMergeSummary } from './claude-memory-merge.ts';
import { MERGED_MARKER } from './fs-vault-storage.ts';

const MERGED_DIRS = ['projects', 'file-history', 'session-env', 'paste-cache'];
const MERGED_FILES = ['history.jsonl'];

interface MergeSummary {
  copied: number;
  identical: number;
  replacedWithLonger: number;
  parked: string[];
  memory: MemoryMergeSummary[];
  historyLines: number;
  state: { projects: number; trusted: number; mcpServers: number } | null;
}

interface StateShape {
  projects?: Record<string, { hasTrustDialogAccepted?: boolean }>;
  mcpServers?: Record<string, unknown>;
}

function copyKeepingTime(src: string, dst: string): void {
  fs.copyFileSync(src, dst);
  const { atime, mtime } = fs.statSync(src);
  fs.utimesSync(dst, atime, mtime); // conversation pickers sort by mtime
}

function mergeFile(src: string, dst: string, label: string, summary: MergeSummary): void {
  if (!fs.existsSync(dst)) {
    copyKeepingTime(src, dst);
    summary.copied++;
    return;
  }
  const a = fs.readFileSync(src);
  const b = fs.readFileSync(dst);
  if (a.equals(b)) {
    summary.identical++;
    return;
  }
  if (src.endsWith('.jsonl')) {
    if (a.length > b.length && a.subarray(0, b.length).equals(b)) {
      copyKeepingTime(src, dst); // ours is older: take theirs
      summary.replacedWithLonger++;
      return;
    }
    if (b.length > a.length && b.subarray(0, a.length).equals(a)) {
      summary.identical++;
      return;
    }
  }
  copyKeepingTime(src, `${dst}.from-${label}`); // diverged: keep both, Claude ignores the parked one
  summary.parked.push(path.relative(path.dirname(path.dirname(dst)), dst));
}

function mergeTree(srcDir: string, dstDir: string, label: string, summary: MergeSummary): void {
  fs.mkdirSync(dstDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const src = path.join(srcDir, entry.name);
    const dst = path.join(dstDir, entry.name);
    if (entry.isSymbolicLink()) continue; // junction into ~/.claude itself
    if (entry.isDirectory()) {
      if (entry.name === 'memory' && path.basename(path.dirname(srcDir)) === 'projects')
        summary.memory.push(mergeMemoryDirs([{ dir: src, label }], dst));
      else mergeTree(src, dst, label, summary);
    } else if (entry.isFile()) {
      mergeFile(src, dst, label, summary);
    }
  }
}

/** Prompt history (↑ in the prompt): union of both files, ordered by timestamp. */
function mergeHistory(srcFile: string, dstFile: string): number {
  if (!fs.existsSync(srcFile)) return 0;
  const lines = (f: string) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean) : []);
  const have = lines(dstFile);
  const known = new Set(have);
  const added = lines(srcFile).filter((l) => !known.has(l));
  if (!added.length) return 0;
  const ts = (l: string): number => {
    try {
      return Number(JSON.parse(l).timestamp) || 0;
    } catch {
      return 0;
    }
  };
  const all = [...have, ...added].map((l, i) => ({ l, i, t: ts(l) })).sort((x, y) => x.t - y.t || x.i - y.i);
  fs.writeFileSync(dstFile, `${all.map((x) => x.l).join('\n')}\n`);
  return added.length;
}

/** Folder trust / per-project settings and user-scope MCP servers from the old state file. */
function mergeState(srcStateFile: string, dstStateFile: string): MergeSummary['state'] {
  const src = readJsonOrNull(srcStateFile) as StateShape | null;
  if (!src) return { projects: 0, trusted: 0, mcpServers: 0 };
  const dst = (fs.existsSync(dstStateFile) ? readJsonOrNull(dstStateFile) : {}) as StateShape | null;
  if (!dst) throw new DomainError('STATE_FILE_UNREADABLE', { file: dstStateFile });
  const out = { projects: 0, trusted: 0, mcpServers: 0 };
  const projects = (dst.projects ||= {});
  for (const [key, entry] of Object.entries(src.projects || {})) {
    const existing = Object.keys(projects).find((k) => pathKey(k) === pathKey(key));
    if (!existing) {
      projects[key] = entry;
      out.projects++;
    } else if (entry.hasTrustDialogAccepted && !projects[existing]?.hasTrustDialogAccepted) {
      projects[existing] = { ...projects[existing], hasTrustDialogAccepted: true };
      out.trusted++;
    }
  }
  for (const [name, server] of Object.entries(src.mcpServers || {})) {
    const servers = (dst.mcpServers ||= {});
    if (!(name in servers)) {
      servers[name] = server;
      out.mcpServers++;
    }
  }
  if (out.projects || out.trusted || out.mcpServers) writeJsonAtomic(dstStateFile, dst, { trailingNewline: false });
  return out;
}

/** Merges one old account folder into the live config; `label` is used in parked file names. */
export function mergeAccountDataIntoLive({
  vaultDir,
  live,
  label,
}: {
  vaultDir: string;
  live: Pick<ClaudeConfigLocation, 'dir' | 'stateFile'>;
  label: string;
}): MergeSummary {
  const summary: MergeSummary = { copied: 0, identical: 0, replacedWithLonger: 0, parked: [], memory: [], historyLines: 0, state: null };
  for (const name of MERGED_DIRS) {
    const src = path.join(vaultDir, name);
    if (fs.existsSync(src) && !fs.lstatSync(src).isSymbolicLink()) mergeTree(src, path.join(live.dir, name), label, summary);
  }
  summary.historyLines = mergeHistory(path.join(vaultDir, 'history.jsonl'), path.join(live.dir, 'history.jsonl'));
  summary.state = mergeState(path.join(vaultDir, '.claude.json'), live.stateFile);
  return summary;
}

/** True when an old folder holds data worth merging (a token-only vault does not). */
function holdsMergeableData(vaultDir: string): boolean {
  if ([...MERGED_DIRS, ...MERGED_FILES].some((name) => fs.existsSync(path.join(vaultDir, name)))) return true;
  const state = readJsonOrNull(path.join(vaultDir, '.claude.json')) as StateShape | null;
  return Boolean(Object.keys(state?.projects ?? {}).length || Object.keys(state?.mcpServers ?? {}).length);
}

export class FsLegacyConfigMerge implements LegacyConfigMerge {
  readonly #live: () => Pick<ClaudeConfigLocation, 'dir' | 'stateFile'>;
  readonly #now: () => Date;

  constructor({ live, now = () => new Date() }: { live: () => Pick<ClaudeConfigLocation, 'dir' | 'stateFile'>; now?: () => Date }) {
    this.#live = live;
    this.#now = now;
  }

  hasUnmergedData(vaultDir: string): boolean {
    return this.#isPending(vaultDir) && holdsMergeableData(vaultDir);
  }

  mergePending(vaults: readonly LegacyVault[], log: (line: string) => void): LegacyMergeResult[] {
    const results: LegacyMergeResult[] = [];
    for (const { accountId, vaultDir, label } of vaults) {
      if (!this.#isPending(vaultDir)) continue;
      const summary = mergeAccountDataIntoLive({ vaultDir, live: this.#live(), label: accountId });
      writeJsonAtomic(path.join(vaultDir, MERGED_MARKER), { mergedAt: this.#now().toISOString(), summary });
      const result = {
        accountId,
        movedFiles: summary.copied + summary.replacedWithLonger,
        historyLines: summary.historyLines,
        parked: summary.parked.length,
      };
      if (result.movedFiles || result.historyLines || result.parked) {
        log(
          `Merged old data of ${label} into ~/.claude: ${result.movedFiles} files, ${result.historyLines} history lines, ${result.parked} kept as *.from-${accountId}`,
        );
      }
      results.push(result);
    }
    return results;
  }

  #isPending(vaultDir: string): boolean {
    return fs.existsSync(vaultDir) && !fs.existsSync(path.join(vaultDir, MERGED_MARKER));
  }
}
