// The turns of a conversation as the owner reads them again (plans/05 §5.6): what they typed, Claude's text, and
// which tools Claude used (names and counts only: tool results, thinking and commands are never shown, they may hold
// secrets). Pure: folded from the facts of the lines on the conversation's active branch (the ACL picks the lines).
//   - a turn starts at a prompt; text and tools before the first prompt of a page belong to no turn and are dropped
//   - Claude's text blocks of one message are joined; separate messages stay separate paragraphs
//   - very long text is cut (the full text stays in Claude Code)
//   - `compacted`: the conversation was summarized after this turn (/compact or automatically)
import type { TranscriptFact } from './transcript-fact.ts';

/** Characters kept of one prompt or one reply paragraph (plans/05 §5.6). */
export const TURN_TEXT_CHARS = 20_000;
/** Turns per page ("Show earlier turns" asks for the previous page). */
export const TURN_PAGE_SIZE = 20;

export interface ToolUse {
  readonly name: string;
  readonly count: number;
}

export interface Turn {
  /** Position on the active branch (0 = the first prompt), so pages can be asked for with `before`. */
  readonly index: number;
  readonly at: string | null;
  readonly prompt: string;
  readonly reply: readonly string[];
  /** In the order Claude first used them. */
  readonly tools: readonly ToolUse[];
  /** Some text of this turn was cut at TURN_TEXT_CHARS characters. */
  readonly cut: boolean;
  readonly compacted: boolean;
}

interface Draft {
  index: number;
  at: string | null;
  prompt: string;
  reply: string[];
  replyOf: string | null;
  tools: Map<string, number>;
  compacted: boolean;
}

/** `text` cut by characters (never inside a surrogate pair); `cut` says whether it was. */
function bounded(text: string): { text: string; cut: boolean } {
  const chars = [...text];
  return chars.length <= TURN_TEXT_CHARS ? { text, cut: false } : { text: `${chars.slice(0, TURN_TEXT_CHARS).join('')}…`, cut: true };
}

const done = (d: Draft): Turn => {
  const prompt = bounded(d.prompt);
  const reply = d.reply.map(bounded);
  return {
    index: d.index,
    at: d.at,
    prompt: prompt.text,
    reply: reply.map((r) => r.text),
    tools: [...d.tools].map(([name, count]) => ({ name, count })),
    cut: prompt.cut || reply.some((r) => r.cut),
    compacted: d.compacted,
  };
};

/** The turns of `facts` (lines of the active branch, in order); the first prompt gets index `first`. */
export function foldTurns(facts: Iterable<TranscriptFact>, first = 0): Turn[] {
  const turns: Turn[] = [];
  let d: Draft | null = null;
  for (const f of facts) {
    if (f.kind === 'prompt') {
      if (d) turns.push(done(d));
      d = { index: first + turns.length, at: f.at, prompt: f.text, reply: [], replyOf: null, tools: new Map(), compacted: false };
      continue;
    }
    if (!d) continue;
    if (f.kind === 'reply') {
      const last = d.reply.length - 1;
      if (d.replyOf === f.messageId && last >= 0) d.reply[last] = `${d.reply[last]}\n\n${f.text}`;
      else d.reply.push(f.text);
      d.replyOf = f.messageId;
    } else if (f.kind === 'tool') {
      d.tools.set(f.name, (d.tools.get(f.name) ?? 0) + 1);
      d.replyOf = null; // text after a tool call is a new paragraph even within one message
    } else if (f.kind === 'compact') d.compacted = true;
  }
  if (d) turns.push(done(d));
  return turns;
}
