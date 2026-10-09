// Project level of the setup map: every folder Claude Code has been launched in (from the shared
// ~/.claude.json), with what that folder adds on top of ~/.claude — CLAUDE.md files,
// .claude/ skills/agents/rules/settings, .mcp.json — plus memory mode and trust.
import fs from 'node:fs';
import path from 'node:path';
import { getLiveConfigAccount } from '../accounts/account-registry.js';
import { readState } from '../../src/infrastructure/claude-code/state-file.ts';
import { pathKey } from '../memory/claude-project-paths.js';
import { getProjectMemoryStatus } from '../memory/project-memory-service.js';
import { inspectScopeDir, summarizeInstructionsFile } from './claude-scope-dir-inspector.js';
import { homeDir } from '../../src/infrastructure/system/home-dir.ts';
import { readJsonOrNull } from '../../src/infrastructure/persistence/json-file.ts';

// Single-active-account model: trust and project MCP live in the one shared ~/.claude.json
const savedAccounts = () => [getLiveConfigAccount()];

function mcpProjectServers(dir) {
  return Object.keys(readJsonOrNull(path.join(dir, '.mcp.json'))?.mcpServers || {});
}

/** CLAUDE.md / CLAUDE.local.md in folders above `dir` (Claude Code loads them too). */
function ancestorInstructionFiles(dir) {
  const found = [];
  for (let cur = path.dirname(dir); cur !== path.dirname(cur); cur = path.dirname(cur)) {
    for (const name of ['CLAUDE.md', 'CLAUDE.local.md']) {
      if (fs.existsSync(path.join(cur, name))) found.push(path.join(cur, name));
    }
  }
  return found;
}

/** Launch folders known to any account → Map(pathKey → { dir, perAccount: { id → entry } }). */
function knownLaunchDirs() {
  const dirs = new Map();
  const home = pathKey(homeDir());
  for (const account of savedAccounts()) {
    for (const [key, entry] of Object.entries(readState(account).projects || {})) {
      const dir = path.resolve(key);
      const k = pathKey(dir);
      if (k === home || path.dirname(dir) === dir || !fs.existsSync(dir)) continue;
      if (!dirs.has(k)) dirs.set(k, { dir, perAccount: {} });
      const slot = dirs.get(k).perAccount;
      // The same folder can be stored twice with different casing — keep "trusted" if any is
      slot[account.id] = {
        trusted: Boolean(slot[account.id]?.trusted || entry.hasTrustDialogAccepted),
        mcpServers: [...new Set([...(slot[account.id]?.mcpServers || []), ...Object.keys(entry.mcpServers || {})])],
      };
    }
  }
  return dirs;
}

function memoryInfo(dir) {
  try {
    const s = getProjectMemoryStatus(dir);
    return {
      root: s.root,
      shared: s.enabled,
      sharedDir: s.sharedMemoryDir,
      sharedFiles: s.sharedMemoryFiles,
      accounts: s.accounts.map((a) => ({ id: a.id, email: a.email, files: a.privateMemoryFiles })),
    };
  } catch {
    return null;
  }
}

function readProject(dir, perAccount) {
  const instructions = {
    claudeMd: summarizeInstructionsFile(path.join(dir, 'CLAUDE.md')) || summarizeInstructionsFile(path.join(dir, '.claude', 'CLAUDE.md')),
    claudeLocalMd: summarizeInstructionsFile(path.join(dir, 'CLAUDE.local.md')),
    agentsMd: summarizeInstructionsFile(path.join(dir, 'AGENTS.md')),
  };
  const scope = inspectScopeDir(path.join(dir, '.claude'));
  const mcpServers = mcpProjectServers(dir);
  const hasOwnConfig = Boolean(instructions.claudeMd || instructions.claudeLocalMd || instructions.agentsMd
    || scope.skills.length || scope.agents.length || scope.commands.length || scope.rules.length
    || scope.outputStyles.length || scope.settings || scope.settingsLocal || mcpServers.length);
  return {
    dir,
    name: path.basename(dir),
    hasOwnConfig,
    ...instructions,
    ...scope,
    mcpServers,
    ancestorInstructions: ancestorInstructionFiles(dir),
    accounts: savedAccounts().map((a) => ({ id: a.id, trusted: false, mcpServers: [], ...perAccount[a.id] })),
    memory: memoryInfo(dir),
  };
}

/** Projects with their own Claude config (full detail) + the rest (paths only). */
export function readProjectScopes() {
  const withConfig = [];
  const globalOnly = [];
  for (const { dir, perAccount } of knownLaunchDirs().values()) {
    const project = readProject(dir, perAccount);
    if (project.hasOwnConfig) withConfig.push(project);
    else globalOnly.push(dir);
  }
  withConfig.sort((a, b) => a.dir.localeCompare(b.dir));
  globalOnly.sort((a, b) => a.localeCompare(b));
  return { projects: withConfig, globalOnlyProjects: globalOnly };
}
