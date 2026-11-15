// Before a terminal window is opened for Claude Code: is `claude` on the PATH that window will run with?
// Without this check the window opened anyway, PowerShell only printed "claude is not recognized" and the
// page reported the launch as done. Same lookup as ClaudeCliRunner (claude-executable.ts), same error code.
import { DomainError } from '../../domain/shared/domain-error.ts';
import { pathOf } from './claude-cli-env.ts';
import { findClaudeExecutable } from './claude-executable.ts';

/** Throws CLAUDE_NOT_FOUND when `claude` is not on the PATH of `env` (the env the new window gets). */
export function assertClaudeInstalled(env: NodeJS.ProcessEnv): void {
  if (!findClaudeExecutable(pathOf(env))) throw new DomainError('CLAUDE_NOT_FOUND');
}
