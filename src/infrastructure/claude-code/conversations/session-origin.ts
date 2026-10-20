// Where Claude Code was started for a session, from the `entrypoint` it writes on transcript lines (undocumented,
// tier B of decision 50): the ONLY place that knows those values. The domain only knows SessionOrigin.
import type { SessionOrigin } from '../../../domain/conversation/transcript-fact.ts';

/**
 * Claude Code's `entrypoint` (seen 2.1.304: "cli", "sdk-cli" for `claude -p`, "claude-vscode", "claude-desktop") in the
 * dashboard's words. Any "sdk…" value is a script (the Agent SDK too); a value Claude Code adds later is "other".
 */
export function sessionOrigin(entrypoint: string | undefined): SessionOrigin | null {
  if (!entrypoint) return null;
  if (entrypoint === 'cli') return 'terminal';
  if (entrypoint.startsWith('sdk')) return 'script';
  if (entrypoint === 'claude-vscode') return 'vscode';
  if (entrypoint === 'claude-desktop') return 'desktop';
  return 'other';
}
