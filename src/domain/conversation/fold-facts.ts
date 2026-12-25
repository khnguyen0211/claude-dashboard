// Folds transcript facts into a ConversationSummary. Pure, and incremental by design: the index reads a
// growing transcript in pieces, so fold(fold(s, a), b) must equal fold(s, a ++ b) for ANY split (unit-tested
// by cutting fixtures everywhere). Token usage follows TranscriptUsageReader: Claude Code repeats a
// message's usage on each of its lines, so consecutive lines with the same key count once (the last wins).
import { stripDiacritics } from '../shared/text.ts';
import { excerpt } from './excerpt.ts';
import type { ConversationSummary, TokenTotals } from './conversation-summary.ts';
import type { TranscriptFact, UsageFact } from './transcript-fact.ts';

const add = (t: TokenTotals, u: UsageFact, sign: 1 | -1): TokenTotals => ({
  input: t.input + sign * u.input,
  output: t.output + sign * u.output,
  cacheWrite: t.cacheWrite + sign * u.cacheWrite,
  cacheRead: t.cacheRead + sign * u.cacheRead,
});

const later = (a: string | null, b: string | null) => (!a ? b : !b ? a : b > a ? b : a);

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

function foldOne(s: Mutable<ConversationSummary>, f: TranscriptFact): void {
  switch (f.kind) {
    case 'meta':
      s.startedAt ??= f.at;
      s.lastActivityAt = later(s.lastActivityAt, f.at);
      s.homeCwd ??= f.cwd;
      s.startedFrom ??= f.startedFrom;
      s.branch = f.branch ?? s.branch;
      s.ccVersion = f.version ?? s.ccVersion;
      return;
    case 'customTitle':
      s.customTitle = excerpt(f.text) ?? s.customTitle;
      return;
    case 'aiTitle':
      s.aiTitle = excerpt(f.text) ?? s.aiTitle;
      return;
    case 'legacySummary':
      s.legacySummary = excerpt(f.text) ?? s.legacySummary;
      return;
    case 'prompt': {
      const text = excerpt(f.text);
      s.prompts += 1;
      s.firstPrompt ??= text;
      s.lastPrompt = text ?? s.lastPrompt;
      return;
    }
    case 'command':
      if (s.prompts === 0 && s.firstCommand === null) s.firstCommand = f.name;
      return;
    case 'reply':
    case 'tool':
      s.hasReply = true;
      return;
    case 'usage': {
      const same = s.lastUsage?.key === f.key;
      s.tokens = add(same && s.lastUsage ? add(s.tokens, s.lastUsage, -1) : s.tokens, f, 1);
      s.lastUsage = f;
      if (!s.models.includes(f.model)) s.models = [...s.models, f.model];
      return;
    }
    case 'relocated':
      s.homeCwd = null; // the next line's cwd is the new home
      return;
    case 'compact':
      return;
  }
}

export function foldFacts(summary: ConversationSummary, facts: Iterable<TranscriptFact>): ConversationSummary {
  const s: Mutable<ConversationSummary> = { ...summary };
  for (const fact of facts) foldOne(s, fact);
  return s;
}

/** The form both sides of a search are compared in: lower case, without diacritics, single spaces. */
export const normalizeSearch = (text: string): string => stripDiacritics(text.toLowerCase()).replace(/\s+/g, ' ').trim();

/** What the search matches: the title candidates and both prompts. */
export function searchText(s: ConversationSummary): string {
  return normalizeSearch([s.customTitle, s.aiTitle, s.legacySummary, s.firstPrompt, s.lastPrompt].filter(Boolean).join(' '));
}
