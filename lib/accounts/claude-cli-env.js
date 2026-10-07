// Environment for running the `claude` CLI as a specific account.
// Active account: CLAUDE_CONFIG_DIR unset (the live ~/.claude). Others: their vault dir
// (only for background `claude -p` / `claude auth login`, never for interactive work).
// Variables Claude Code sets for its own child processes are dropped: when the dashboard itself
// was started from inside Claude Code, they would make every launched `claude` think it is nested.
const INHERITED_FROM_CLAUDE = ['CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT', 'CLAUDE_CODE_SSE_PORT'];

export function claudeEnvFor(account) {
  const env = { ...process.env };
  for (const key of INHERITED_FROM_CLAUDE) delete env[key];
  if (account.envConfigDir) env.CLAUDE_CONFIG_DIR = account.envConfigDir;
  else delete env.CLAUDE_CONFIG_DIR;
  return env;
}
