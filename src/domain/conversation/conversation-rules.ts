// How Claude Code itself presents a conversation, mirrored so the dashboard and `/resume` agree
// (decision 48; Claude Code docs "Manage sessions", checked with 2.1.304):
//   title:   "the session name if you set one, otherwise the AI-generated session title, conversation
//            summary, or first prompt"
//   listed:  sessions created with `claude -p` / the Agent SDK, and sessions whose first prompt was a
//            `/loop` command, are left out of the session picker and of `claude --continue`
//            + the owner's choice (decision 53): one with nothing to name it by is left out too (only local
//            commands ran: nothing to read or continue), except when Claude Code changed the format (it can
//            still be resumed, decision 50)
// Only the documented behaviour lives here; which transcript values mean "a script" is the ACL's business.
import type { ConversationSummary } from './conversation-summary.ts';

/** The documented slash command whose sessions /resume leaves out when it opens them. */
const HIDDEN_FIRST_COMMANDS: ReadonlySet<string> = new Set(['/loop']);

/** Null when Claude Code had nothing to name it by (such a conversation is not listed). */
export const conversationTitle = (s: ConversationSummary): string | null => s.customTitle ?? s.aiTitle ?? s.legacySummary ?? s.firstPrompt;

/** True when the dashboard lists it: what Claude Code's own session picker shows, and has a title (or an unknown format). */
export const isListed = (s: ConversationSummary, readable = true): boolean =>
  s.startedFrom !== 'script' &&
  !(s.firstCommand !== null && HIDDEN_FIRST_COMMANDS.has(s.firstCommand)) &&
  (!readable || conversationTitle(s) !== null);
