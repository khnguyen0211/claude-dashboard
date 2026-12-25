// Environment for running the `claude` CLI as a specific account.
// Active account: CLAUDE_CONFIG_DIR unset (the live ~/.claude). Others: their vault dir
// (background `claude -p` / `claude auth login`, and a project opened with that account side by side: plans/16).
// Variables Claude Code sets for its own child processes are dropped: when the dashboard itself
// was started from inside Claude Code, they would make every launched `claude` think it is nested.
// PATH entries `...\node_modules\.bin` are dropped too: `npm start` / `npm run dev` put one per parent
// folder on PATH, and a stray `~/node_modules/@anthropic-ai/claude-code` (2.1.224 on this machine,
// seen 07/10/2026) then shadowed the user's real Claude Code (2.1.292) for every `claude` we start.
import path from 'node:path';
import type { ClaudeConfigTarget } from '../../application/ports/claude-cli.ts';

// What Claude Code sets for the processes it starts (2.1.304, seen 20/10/2026). Inherited, they bind the new
// `claude` to the parent session: an interactive one then wrote no transcript at all.
const INHERITED_FROM_CLAUDE = [
  'CLAUDECODE',
  'CLAUDE_CODE_ENTRYPOINT',
  'CLAUDE_CODE_SSE_PORT',
  'CLAUDE_CODE_CHILD_SESSION',
  'CLAUDE_CODE_SESSION_ID',
  'CLAUDE_CODE_SESSION_ATTENDED',
  'CLAUDE_CODE_MESSAGING_SOCKET',
  'CLAUDE_CODE_MESSAGING_TOKEN',
  'CLAUDE_CODE_EXECPATH',
  'CLAUDE_PID',
  'CLAUDE_EFFORT',
];

/** Where a `claude` run keeps its config: null = the live ~/.claude (CLAUDE_CONFIG_DIR unset). */
export type ClaudeRunTarget = ClaudeConfigTarget;

const isNodeModulesBin = (dir: string) => /[\\/]node_modules[\\/]\.bin[\\/]?$/i.test(dir.trim());

/** PATH without npm's per-project `node_modules\.bin` entries (order of the rest kept). */
export function pathWithoutNodeModulesBin(value = ''): string {
  return value
    .split(path.delimiter)
    .filter((dir) => dir && !isNodeModulesBin(dir))
    .join(path.delimiter);
}

/** The PATH value of an env object, whatever its spelling (Windows keys are case-insensitive). */
export function pathOf(env: NodeJS.ProcessEnv): string {
  const key = Object.keys(env).find((k) => k.toUpperCase() === 'PATH');
  return key ? (env[key] ?? '') : '';
}

export function claudeEnvFor(target: ClaudeRunTarget, baseEnv: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...baseEnv };
  for (const key of INHERITED_FROM_CLAUDE) delete env[key];
  // A copied env object is case-sensitive: fix whichever spelling of PATH exists
  for (const key of Object.keys(env).filter((k) => k.toUpperCase() === 'PATH')) env[key] = pathWithoutNodeModulesBin(env[key]);
  if (target.envConfigDir) env.CLAUDE_CONFIG_DIR = target.envConfigDir;
  else delete env.CLAUDE_CONFIG_DIR;
  // Sandboxed run (CAD_HOME, tests): Claude Code must resolve ~/.claude in the same temp home,
  // never the owner's real one (e.g. a `claude auth logout` of the "active" test account)
  if (baseEnv.CAD_HOME) {
    env.USERPROFILE = baseEnv.CAD_HOME;
    env.HOME = baseEnv.CAD_HOME;
  }
  return env;
}
