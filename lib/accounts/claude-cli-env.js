// Environment for running the `claude` CLI as a specific account.
// Default account: CLAUDE_CONFIG_DIR unset. Others: CLAUDE_CONFIG_DIR = their config dir.

export function claudeEnvFor(account) {
  const env = { ...process.env };
  if (account.envConfigDir) env.CLAUDE_CONFIG_DIR = account.envConfigDir;
  else delete env.CLAUDE_CONFIG_DIR;
  return env;
}
