// Project level of the setup map: every folder Claude Code has been launched in (from the shared
// ~/.claude.json), with what that folder adds on top of ~/.claude: CLAUDE.md files, .claude/
// components (COMPONENT_KINDS), .mcp.json, plus memory mode and trust.
import fs from 'node:fs';
import path from 'node:path';
import { readJsonOrNull } from '../../persistence/json-file.ts';
import { pathKey } from '../../system/path-key.ts';
import { readState } from '../state-file.ts';
import { summarizeInstructionsFile } from './markdown-meta.ts';
import { inspectScopeDir, scopeHasConfig } from './scope-dir-inspector.ts';
import type { SetupMapSources } from './setup-map-sources.ts';

interface ProjectEntry {
  readonly hasTrustDialogAccepted?: boolean;
  readonly mcpServers?: Record<string, unknown>;
}

interface PerOwner {
  trusted: boolean;
  mcpServers: string[];
}

const mcpProjectServers = (dir: string) =>
  Object.keys((readJsonOrNull(path.join(dir, '.mcp.json')) as { mcpServers?: object } | null)?.mcpServers || {});

/** CLAUDE.md / CLAUDE.local.md in folders above `dir` (Claude Code loads them too). */
function ancestorInstructionFiles(dir: string): string[] {
  const found: string[] = [];
  for (let cur = path.dirname(dir); cur !== path.dirname(cur); cur = path.dirname(cur)) {
    for (const name of ['CLAUDE.md', 'CLAUDE.local.md']) if (fs.existsSync(path.join(cur, name))) found.push(path.join(cur, name));
  }
  return found;
}

/** Launch folders from the live state file (home, drive roots and deleted folders skipped). */
function knownLaunchDirs({ home, live, liveOwnerId }: SetupMapSources): Map<string, { dir: string; perOwner: Record<string, PerOwner> }> {
  const dirs = new Map<string, { dir: string; perOwner: Record<string, PerOwner> }>();
  const owner = liveOwnerId();
  for (const [key, entry] of Object.entries((readState(live).projects as Record<string, ProjectEntry>) || {})) {
    const dir = path.resolve(key);
    const k = pathKey(dir);
    if (k === pathKey(home) || path.dirname(dir) === dir || !fs.existsSync(dir)) continue;
    if (!dirs.has(k)) dirs.set(k, { dir, perOwner: {} });
    const slot = (dirs.get(k) as { perOwner: Record<string, PerOwner> }).perOwner;
    // The same folder can be stored twice with different casing: keep "trusted" if any is
    slot[owner] = {
      trusted: Boolean(slot[owner]?.trusted || entry.hasTrustDialogAccepted),
      mcpServers: [...new Set([...(slot[owner]?.mcpServers || []), ...Object.keys(entry.mcpServers || {})])],
    };
  }
  return dirs;
}

function readProject(dir: string, perOwner: Record<string, PerOwner>, sources: SetupMapSources) {
  const instructions = {
    claudeMd: summarizeInstructionsFile(path.join(dir, 'CLAUDE.md')) || summarizeInstructionsFile(path.join(dir, '.claude', 'CLAUDE.md')),
    claudeLocalMd: summarizeInstructionsFile(path.join(dir, 'CLAUDE.local.md')),
    agentsMd: summarizeInstructionsFile(path.join(dir, 'AGENTS.md')),
  };
  const scope = inspectScopeDir(path.join(dir, '.claude'));
  const mcpServers = mcpProjectServers(dir);
  const owner = sources.liveOwnerId();
  return {
    dir,
    name: path.basename(dir),
    hasOwnConfig: Boolean(
      instructions.claudeMd || instructions.claudeLocalMd || instructions.agentsMd || scopeHasConfig(scope) || mcpServers.length,
    ),
    ...instructions,
    ...scope,
    mcpServers,
    ancestorInstructions: ancestorInstructionFiles(dir),
    accounts: [{ id: owner, trusted: false, mcpServers: [] as string[], ...perOwner[owner] }],
    memory: sources.projectMemory(dir),
  };
}

/** Projects with their own Claude config (full detail) + the rest (paths only). */
export function readProjectScopes(sources: SetupMapSources) {
  const withConfig: Array<ReturnType<typeof readProject>> = [];
  const globalOnly: string[] = [];
  for (const { dir, perOwner } of knownLaunchDirs(sources).values()) {
    const project = readProject(dir, perOwner, sources);
    if (project.hasOwnConfig) withConfig.push(project);
    else globalOnly.push(dir);
  }
  withConfig.sort((a, b) => a.dir.localeCompare(b.dir));
  globalOnly.sort((a, b) => a.localeCompare(b));
  return { projects: withConfig, globalOnlyProjects: globalOnly };
}
