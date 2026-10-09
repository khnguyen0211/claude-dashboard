// Environment for running the `claude` CLI as a specific account.
// Active account: CLAUDE_CONFIG_DIR unset (the live ~/.claude). Others: their vault dir
// (only for background `claude -p` / `claude auth login`, never for interactive work).
// Variables Claude Code sets for its own child processes are dropped: when the dashboard itself
// was started from inside Claude Code, they would make every launched `claude` think it is nested.
// PATH entries `...\node_modules\.bin` are dropped too: `npm start` / `npm run dev` put one per parent
// folder on PATH, and a stray `~/node_modules/@anthropic-ai/claude-code` (2.1.224 on this machine,
// seen 07/10/2026) then shadowed the user's real Claude Code (2.1.292) for every `claude` we start.
import path from 'node:path';

const INHERITED_FROM_CLAUDE = ['CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'CLAUDE_CODE_SSE_PORT'];

const isNodeModulesBin = (dir) => /[\\/]node_modules[\\/]\.bin[\\/]?$/i.test(dir.trim());

/** PATH without npm's per-project `node_modules\.bin` entries (order of the rest kept). */
export function pathWithoutNodeModulesBin(value = '') {
  return value.split(path.delimiter).filter((dir) => dir && !isNodeModulesBin(dir)).join(path.delimiter);
}

export function claudeEnvFor(account, baseEnv = process.env) {
  const env = { ...baseEnv };
  for (const key of INHERITED_FROM_CLAUDE) delete env[key];
  // Windows env keys are case-insensitive but a copied object is not: fix whichever spelling exists
  for (const key of Object.keys(env).filter((k) => k.toUpperCase() === 'PATH')) env[key] = pathWithoutNodeModulesBin(env[key]);
  if (account.envConfigDir) env.CLAUDE_CONFIG_DIR = account.envConfigDir;
  else delete env.CLAUDE_CONFIG_DIR;
  // Sandboxed run (CAD_HOME, tests): Claude Code must resolve ~/.claude in the same temp home,
  // never the owner's real one (e.g. a `claude auth logout` of the "active" test account)
  if (baseEnv.CAD_HOME) {
    env.USERPROFILE = baseEnv.CAD_HOME;
    env.HOME = baseEnv.CAD_HOME;
  }
  return env;
}
