// What one line of a Claude Code transcript tells the dashboard, as plain data. The Claude Code
// anti-corruption layer (src/infrastructure/claude-code/conversations/) turns lines into facts; everything
// past it (summary, title, turns) only knows facts, never the transcript format, which Claude Code says is
// internal and changes between versions (decision 50).

/**
 * Where Claude Code was started for the session, in the dashboard's words (the ACL maps Claude Code's own values):
 * the terminal, a script (`claude -p` / Agent SDK: left out of /resume like Claude Code does), VS Code, the desktop app,
 * or something else Claude Code may add later.
 */
export type SessionOrigin = 'terminal' | 'script' | 'vscode' | 'desktop' | 'other';

/** Token counts of one API response, deduplicated by `key` (message id + request id). */
export interface UsageFact {
  readonly kind: 'usage';
  readonly key: string;
  readonly model: string;
  readonly input: number;
  readonly output: number;
  readonly cacheWrite: number;
  readonly cacheRead: number;
}

export type TranscriptFact =
  /** Context every line carries; null fields were absent. */
  | {
      readonly kind: 'meta';
      readonly at: string | null;
      readonly cwd: string | null;
      readonly branch: string | null;
      readonly version: string | null;
      readonly startedFrom: SessionOrigin | null;
    }
  /** /rename, --name: the owner's name for the session. */
  | { readonly kind: 'customTitle'; readonly text: string }
  /** The title Claude Code generated (rewritten as the conversation goes on: the last one wins). */
  | { readonly kind: 'aiTitle'; readonly text: string }
  /** Older Claude Code versions' summary line. */
  | { readonly kind: 'legacySummary'; readonly text: string }
  /** Something the owner typed (never a tool result, a slash command or text Claude Code generated). */
  | { readonly kind: 'prompt'; readonly at: string | null; readonly text: string }
  /** A slash command the owner ran (/usage, /loop…): not a prompt. */
  | { readonly kind: 'command'; readonly at: string | null; readonly name: string }
  /** Text Claude wrote (one content block). */
  | { readonly kind: 'reply'; readonly at: string | null; readonly messageId: string; readonly text: string }
  /** A tool Claude called; `brief` is a short safe detail (a relative path), never a command line. */
  | { readonly kind: 'tool'; readonly at: string | null; readonly messageId: string; readonly name: string; readonly brief: string | null }
  | UsageFact
  /** The conversation was summarized (/compact or automatically). */
  | { readonly kind: 'compact'; readonly at: string | null }
  /** `/cd` moved the session to another folder: the next working directory is its new home. */
  | { readonly kind: 'relocated' };
