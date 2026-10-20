// How Claude Code itself presents a conversation, mirrored so the dashboard and `/resume` agree
// (decision 48; Claude Code docs "Manage sessions", checked with 2.1.304):
//   title:   "the session name if you set one, otherwise the AI-generated session title, conversation
//            summary, or first prompt"
//   listed:  sessions created with `claude -p` / the Agent SDK, and sessions whose first prompt was a
//            `/loop` command, are left out of the session picker and of `claude --continue`
import type { ConversationSummary } from './conversation-summary.ts';

/** Entry points of sessions Claude Code leaves out of `/resume` (`claude -p`, Agent SDK). */
const SCRIPT_ENTRYPOINTS: ReadonlySet<string> = new Set(['sdk-cli']);
const HIDDEN_FIRST_COMMANDS: ReadonlySet<string> = new Set(['/loop']);

/** Where the conversation was held, when not the terminal (shown as a small label). */
export type ConversationSource = 'cli' | 'vscode' | 'desktop';
const SOURCES: Readonly<Record<string, ConversationSource>> = { cli: 'cli', 'claude-vscode': 'vscode', 'claude-desktop': 'desktop' };

export const conversationSource = (s: ConversationSummary): ConversationSource | null =>
  s.entrypoint !== null ? (SOURCES[s.entrypoint] ?? null) : null;

/** Null when Claude Code had nothing to name it by (the UI shows "(không có prompt)"). */
export const conversationTitle = (s: ConversationSummary): string | null => s.customTitle ?? s.aiTitle ?? s.legacySummary ?? s.firstPrompt;

/** True when Claude Code's own session picker shows this session. */
export const isListed = (s: ConversationSummary): boolean =>
  !(s.entrypoint !== null && SCRIPT_ENTRYPOINTS.has(s.entrypoint)) &&
  !(s.firstCommand !== null && HIDDEN_FIRST_COMMANDS.has(s.firstCommand));
